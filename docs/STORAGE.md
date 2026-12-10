# Object storage (Cloudflare R2)

Uploaded files live in Cloudflare R2, reached over its S3 API from the server
only. Code: `lib/infra/storage/` (public entry `object-storage.ts`). Supabase
still runs Auth and Postgres; its Storage buckets are retired (see below).

## Buckets

One R2 bucket per logical bucket, named `{R2_BUCKET_PREFIX}-{bucket}`. They are
separate because R2 sets public access per bucket.

| Logical bucket | Access | Keys | Written by | Read by |
|---|---|---|---|---|
| `avatars` | **public**, custom domain `media.kallo.fit` (prod) | `{userId}/{uuid}.webp` | `uploadMyAvatar` (sharp re-encode, after type/size/magic-byte checks) | anyone with the URL (`avatarUrlFor`) |
| `feedback-screenshots` | private | `{userId}/{uuid}.{ext}` | `uploadFeedbackScreenshotAction` | admins, through a 5-minute presigned URL |
| `nutrition-labels` | private | `{userId}/{scanId}.{ext}` | the label scanner (metadata stripped) | the owner, through a 10-minute presigned URL (`GET /api/v1/nutrition-label/images/{id}`) |

Rows store the **key**, never a URL, so moving storage needs no data migration.

## Security model

- **No client holds a storage credential.** Browser and mobile upload to our
  routes; the server validates the bytes, builds the key from the session's
  user id plus a random UUID, and writes with the app's R2 token. With Supabase
  Storage the owner-prefix rule was backed up by `storage.objects` RLS; here
  the server-built key is the rule, and `submitFeedbackAction` /
  `isOwnAvatarPath` re-check the `{userId}/` prefix on any key read back from a
  row.
- **Writes never overwrite** (`If-None-Match: *`).
- **Bucket size/type rules carried over** from the Supabase buckets
  (`bucket-rules.ts`): `avatars` WebP only, ≤ 500 KB, so a public object can
  never be served as HTML/SVG; `nutrition-labels` JPEG/PNG/WebP ≤ 4 MiB;
  `feedback-screenshots` JPEG/PNG/WebP ≤ 5 MB. Checked on every `putObject`.
- **Private objects** are only reachable through presigned GETs (path-style, on
  `https://{R2_ACCOUNT_ID}.r2.cloudflarestorage.com`) with short lifetimes.
- **Account deletion** purges `{userId}/` in all three R2 buckets before the
  Auth user is deleted, and fails closed if a purge cannot be confirmed. Feedback
  screenshots are new here: on Supabase they were never purged, and their
  `user_feedback` rows cascade with Auth, which left the images orphaned. `removePrefix` refuses an empty or unterminated prefix, so a bad id
  can never widen a purge.
- **Credentials**: one R2 API token per environment, *Object Read & Write*,
  scoped to that environment's three buckets only.
- **CSP**: `img-src` allows the avatar origin (`NEXT_PUBLIC_AVATAR_BASE_URL`)
  and the account's S3 origin (`R2_ACCOUNT_ID`), both read at `next build`.
- **Sign-in pictures**: `public_profiles.avatar_url` is synced from auth
  metadata the account owner can write, and phones load it outside the CSP.
  `externalAvatarUrl` (`lib/domain/social/identity/external-avatar-url.ts`)
  passes only an https URL with no userinfo or port, ≤ 2048 characters, on
  `*.googleusercontent.com` or the avatar origin; anything else is null (the
  initials disc). It runs when the URL is stored (`requireUserWithAvatar`) and
  in every projection that hands it to someone else (`toPublicIdentity`, the
  meal-share invites list, the push sender).

## Configuration

| Variable | Where | Notes |
|---|---|---|
| `R2_ACCOUNT_ID` | runtime env + Docker build arg | Cloudflare account id (public) |
| `R2_ACCESS_KEY_ID` / `R2_SECRET_ACCESS_KEY` | runtime secret | prod: Secret Manager `kallo-prod-r2-access-key-id` / `kallo-prod-r2-secret-access-key` |
| `R2_BUCKET_PREFIX` | runtime env | `kallo-prod` in prod, `kallo-dev` locally |
| `NEXT_PUBLIC_AVATAR_BASE_URL` | Docker build arg (GitHub variable) | `https://media.kallo.fit` in prod; dev uses the `kallo-dev-avatars` r2.dev URL |
| `CLOUDFLARE_ANALYTICS_TOKEN` | runtime secret | read-only (*Account Analytics: Read*), for the free-tier cap; prod: Secret Manager `kallo-prod-cloudflare-analytics-token` |

CI refuses to publish an image without `NEXT_PUBLIC_AVATAR_BASE_URL` and
`R2_ACCOUNT_ID`, and the prod deploy checks both plus the two secrets before
deploying. A missing credential makes every storage call throw a clear error.
`removeMyAvatar` and `deleteAccountAction` check the credentials before their
first write, so they fail without half-finishing.

## Free-tier hard cap

Cloudflare has no spend limit for R2 (budget alerts only notify), so the app
caps itself at **95% of each free-tier meter** — `lib/infra/storage/usage-cap.ts`.

| Meter (free / month) | Cap | Past the cap |
|---|---|---|
| Storage, 10 GB-month | 9.5 GB stored now | uploads refused |
| Class A (PUT, LIST…), 1M | 950k | uploads refused |
| Class B (GET, HEAD…), 10M | 9.5M | no presigned links; `avatarUrlFor` returns null (clients show initials / the OAuth picture) |

**Public avatar reads** go straight to `media.kallo.fit`, so the app cannot
stop a URL it already handed out. They are bounded at the edge instead, the
way CDN-served images usually are: avatars are immutable (a new random key per
upload) and carry `Cache-Control: public, max-age=300, s-maxage=86400`, the
zone runs Smart Tiered Cache, a Cache Rule on `media.kallo.fit` respects those
headers (edge and browser TTL from the origin), and a WAF custom rule blocks
any `media.kallo.fit` request with a query string — ignoring the query string
in the cache key is Enterprise-only, and without the block every `?x=…` would
be a fresh R2 read. R2 then sees about one
read per avatar per day — ~30k Class B a month for 1,000 avatars. A
deleted avatar can stay at the edge for up to a day for someone who already has
its unguessable URL. A Cloudflare budget alert is the safety net.

- Refused uploads answer `503 STORAGE_PAUSED` ("Photo uploads are paused…");
  label scans still work, the photo is just not kept. **Deletes are never
  capped** (they are free, and erasure must not block).
- Usage comes from the GraphQL Analytics API for the **whole account** —
  dev and prod share one free tier — over the **trailing 31 days**, which
  contains any billing period-to-date whatever day the cycle starts. It only
  over-counts, so the cap can trip a little early but never late.
- Read at most every 5 minutes per instance. If a read fails, the last good
  answer is kept for up to an hour; with no answer, uploads stop and reads go
  on (an analytics outage should not blank every avatar).
- Without `CLOUDFLARE_ANALYTICS_TOKEN` the cap is off and logs so; the prod
  deploy refuses to start without the secret.

## Provisioning a new environment

```bash
bunx wrangler r2 bucket create <prefix>-avatars
bunx wrangler r2 bucket create <prefix>-feedback-screenshots
bunx wrangler r2 bucket create <prefix>-nutrition-labels
# Public avatars on a custom domain in a zone on this account:
bunx wrangler r2 bucket domain add <prefix>-avatars --domain <host> --zone-id <zone>
```

**kallo.fit gotcha:** the zone has a Worker route `*.kallo.fit/* → kallo-proxy`
that forwards every subdomain to Cloud Run, so `media.kallo.fit` needs its own
route with **no Worker** (`media.kallo.fit/*`, created 2026-10-08) — without it
the avatar domain answers with the app's locale redirect instead of R2.

Then create an R2 API token (Dashboard → R2 → Manage API tokens → *Object Read
& Write*, limited to the three buckets) and store its Access Key ID and Secret
Access Key as the two secrets above.

## The Supabase Storage migration (finished)

Uploads moved from Supabase Storage to R2 in #416 on 2026-10-08: every object
was copied under the same key, and for one week the Supabase buckets stayed as
the rollback path, with every R2 delete mirrored to them. That week is over and
the leftovers are retired:

- `20261015020000_drop_supabase_storage_policies.sql` drops the buckets'
  remaining `storage.objects` policies (applied by the owner, like every
  migration).
- Supabase forbids SQL deletes on its storage tables, so the buckets
  themselves are emptied and deleted through the Storage API by an owner-run
  script — a dry run by default, which prints each bucket's object count:

```bash
bun --env-file=<env> scripts/ops/delete-supabase-storage-buckets.ts            # dry run
bun --env-file=<env> scripts/ops/delete-supabase-storage-buckets.ts --confirm  # empty + delete
```

## Tests

- `lib/infra/storage/__tests__/object-storage.test.ts`: the S3 commands, with
  the client mocked (`aws-sdk-client-mock`).
- `lib/infra/storage/__tests__/object-storage.r2.test.ts`: the same module
  against real R2 (conditional put, presigned and public reads, prefix purge).
  Skipped unless `R2_INTEGRATION_TEST=1`, and never runs on a `*prod*` prefix:
  `R2_INTEGRATION_TEST=1 bun --env-file=.env.local run test -- lib/infra/storage/`
- `lib/infra/storage/__tests__/sdk-loading.test.ts`: the S3 SDK loads on the
  first storage call, not when `object-storage.ts` is imported. About 30 routes
  import that file only for `storageReadsAllowed()` (through `avatarUrlFor`),
  and a top-level SDK import made each server's first friends or notifications
  request load 28 SDK modules it never used.
- Callers' tests mock `@/lib/infra/storage/object-storage` itself.
