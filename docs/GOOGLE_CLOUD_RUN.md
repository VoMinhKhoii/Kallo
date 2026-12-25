# Google Cloud Run Setup

This repo deploys a single production service via `cloud-run-prod.yml`:

- **Production service** (`kallo-prod`): Deployed manually (`workflow_dispatch` from `main`) for a `main` SHA with a green CI run; applies pending migrations behind a GCS lease, then blue-green promotes after a smoke check and an SEO crawl check
- Artifact Registry: One immutable image per `main` commit SHA (built + pushed by CI; PRs build but do not push), pruned by a cleanup policy — see [Image retention](#image-retention)
- Authentication: GitHub Actions via Workload Identity Federation (WIF)

## Deployment Model

1. CI builds a local image for same-repository pull requests that touch image
   inputs, then smoke-tests the card worker. Both PR and main builds use
   Docker's default builder. The build stage inherits the installed dependencies
   directly. Only the standalone output and worker dependencies enter the runtime image.
2. After review and verification, merge to `main`; its CI run pushes
   `kallo:<sha>`, built with `NEXT_DEPLOYMENT_ID=<sha>` so every static asset
   URL carries `?dpl=<sha>` (`deploymentId` in `next.config.ts`). Two builds
   never share an asset URL, so a 404 Cloudflare cached for one build (Next
   marks a missing `/_next/static` file `s-maxage=31536000`) cannot reach
   another.
3. Dispatch `cloud-run-prod.yml` from `main` (optionally with a `sha`).
4. The prod job acquires its GCS lease, tags the image `prod-<sha>`
   (exempting it from cleanup), applies pending migrations, deploys a
   no-traffic candidate, smoke-tests it, crawl-checks it (below), warms its
   API routes and landing images, and only then promotes traffic.
   - The warm-up step requests the reads the phone app and the web shell open
     with. It sends no session, so each answers 401 without touching the
     database. Next loads a route's code on its first request, so without this
     the first app launch on a new instance took 550–1000 ms per call (40–200 ms
     once warm). It is best-effort and never fails the deploy.
   - A second best-effort step resizes the landing page's comparison paintings
     (`public/landing/meals/compare-*.webp`) at Next's default device widths.
     Cloudflare does not cache `/_next/image`, and a new instance resizes each
     image on first request (120–860 ms on one vCPU, delaying the visitor's
     other requests). Warm, a resized copy is served in about 5 ms. Because
     Next keeps these copies on the instance's own disk, an instance Cloud Run
     starts later begins cold again.
   - The instance itself opens its database pool and loads the token-signing
     keys at boot (`instrumentation.ts`).
   - The revision runs with `NODE_OPTIONS=--max-semi-space-size=64`: a 64 MiB V8
     semi-space, so a young generation of up to ~192 MiB (three semi-spaces)
     instead of ~48 MiB. With the default 16 MiB, a full garbage collection ran
     every 30–60 s and paused every request in flight for 80–460 ms. The
     server logs any pause of 50 ms or more as `gc-pause`
     (`lib/infra/telemetry/monitoring/gc-pauses.ts`); the workflow comment has
     the measurements.
   - A `/api/v1/dashboard` request still running after 10 s logs one
     `request-stalled` line (`lib/infra/telemetry/monitoring/request-stall.ts`).
     It names the loaders still waiting and every database query in flight for
     5 s or more, `BEGIN`, `COMMIT` and `ROLLBACK` included (the client patches
     postgres.js's query `handle` once, in `lib/infra/db/in-flight-queries.ts`).
     For each query it says whether it came through the pool's queue or is
     tied to one connection (a transaction, or a new connection's setup),
     whether postgres.js put it on a connection, whether it is first in line
     there, and that connection's pid (behind the Supavisor pooler, the pooler
     connection's, not a Postgres backend's). Two app dashboard calls hung for the full 60 s in December
     2026 without ever reaching Postgres as a slow query; this line tells a
     query that was never sent from one the pooler never answered.

### SEO crawl check

`scripts/seo/crawl-check.ts` reads the site the way a crawler that runs no
JavaScript does. It fails when a sitemap page stops answering 200 without a
redirect, loses its self canonical, its single `<title>` or its meta
description, turns noindex (meta tag or `X-Robots-Tag`), loses its `<main>`,
or puts its `<h1>` after the footer (the article streamed hidden, as on
2026-11-07). It also fails when robots.txt blocks the site or stops naming the
sitemap, when a made-up food page stops answering 404, and, with `--live`,
when a page the live sitemap lists now answers 404 or 410 (retire a page with
a redirect).

- **CI** (`Build` job): after `next build`, starts `.next/standalone/server.js`
  on port 3000 and runs the check with `--live https://kallo.fit`.
- **Prod** (`Crawl check the candidate (SEO)` step, after the smoke check): runs
  it on the candidate URL, sending the origin secret as `X-Origin-Verify`. A
  failure leaves the candidate without traffic, like a failed smoke check. A
  redeploy of a commit from before the script skips the step.
- **Locally**: `bun scripts/seo/crawl-check.ts https://kallo.fit` (or a local
  build's URL; add `--live https://kallo.fit` to compare sitemaps). It prints a
  `PROBLEM` line for each failure and exits 1.

There is no staging, internal, or preview deployment.
Sandbox billing tests run locally (or through an explicitly approved temporary
tunnel) until a separate QA lane is designed.

## What the workflows expect

The workflows in `.github/workflows/` assume:

- Google Cloud project, billing, and APIs are already enabled
- Artifact Registry stores images in a Docker repo named by
  `GCP_ARTIFACT_REPO`
- GitHub Actions authenticates with `google-github-actions/auth@v3`
  through WIF
- Cloud Run runtime secrets come from Secret Manager
- the shared CI image uses GitHub repo variables for
  `NEXT_PUBLIC_SUPABASE_URL` and
  `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`

## Apple push notifications

Production uses a topic-specific APNs key for `com.khoivo.nham` under team
`ZNG57U88R5`. The private `.p8` is stored in Secret Manager as
`kallo-prod-apns-key-p8`; the non-secret key ID is the GitHub repository variable
`APNS_KEY_ID`. Never commit the private key or put it in a client build.

The production workflow validates both settings and injects `APNS_KEY_P8`,
`APNS_KEY_ID`, `APNS_TEAM_ID`, `APNS_BUNDLE_ID`, and `APNS_PRODUCTION=true`.
Create the secret with an enabled version accessible to the runtime service
account before deploying this workflow. When rotating the key, update the secret
version and repository variable together, then deploy.

TestFlight and App Store builds use production APNs. Local Debug builds require
an independently configured sandbox key and `APNS_PRODUCTION=false`; do not use
the production-only key for local sandbox delivery. Apple capability and signing
profile requirements are in [mobile releasing](../apps/docs/mobile/releasing.md#push-notifications-apns--what-ci-cannot-do-for-you).

## Android push notifications (optional until configured)

Android pushes go through Firebase Cloud Messaging (`lib/infra/push/fcm.ts`,
[ADR 0042](adr/0042-android-push-uses-fcm-without-the-firebase-sdks.md)). There
is no key to store: the app sends with the runtime service account's own token.
The deploy passes the GitHub repository variable `FCM_PROJECT_ID` through; while
it is unset, Android push is off and iOS is unaffected.

Two owner steps turn it on. First, let the runtime service account send. The
narrowest predefined role with the permission,
`roles/firebasecloudmessaging.admin`, also manages topic subscriptions, so
create a role with that one permission:

```bash
gcloud iam roles create kalloPushSender --project=cal-487315 \
  --title="Kallo push sender" --stage=GA \
  --permissions=cloudmessaging.messages.create
gcloud projects add-iam-policy-binding cal-487315 \
  --member="serviceAccount:$GCP_RUNTIME_SERVICE_ACCOUNT" \
  --role="projects/cal-487315/roles/kalloPushSender" --condition=None
```

Then set the variable and deploy:

```bash
gh variable set FCM_PROJECT_ID --body cal-487315
```

Do this before an Android build with the Firebase key reaches people: phones
register as soon as they have such a build, and until the variable is set their
pushes are dropped.

Use the project the Android app is registered in. With any other project FCM
answers `SENDER_ID_MISMATCH` and nothing is delivered. `FCM send failed (403)
PERMISSION_DENIED` in the logs means the role is missing. Neither deletes a
registration.

To turn Android push off, `gh variable delete FCM_PROJECT_ID` and deploy.

## Meal reminders (optional until configured)

The reminder scheduler (`docs/NOTIFICATIONS.md` → "Reminders") needs two
secrets, mounted as a pair by the "Detect the optional meal-reminder secrets"
step of `cloud-run-prod.yml`; a deploy with only one of them fails on purpose:

- `kallo-prod-reminder-tick-secret` → `REMINDER_TICK_SECRET`: the bearer
  `POST /api/v1/reminders/tick` requires. The same value is set on the
  `kallo-proxy` Worker (`apps/kallo-proxy/README.md` → "Reminder cron"), whose
  cron trigger calls the route every 15 minutes.
- `kallo-prod-reminder-action-secret` → `REMINDER_ACTION_SECRET`: the HMAC key
  for the signed token a reminder's lock-screen "That was everything" button
  posts to `POST /api/v1/reminders/close-day`. Server-only; never
  give it to the Worker. Rotating it voids the buttons on reminders already
  delivered (at most 36 hours' worth).

```bash
 openssl rand -base64 32 | tr -d '\n' | gcloud secrets create \
  kallo-prod-reminder-tick-secret --data-file=-
 openssl rand -base64 32 | tr -d '\n' | gcloud secrets create \
  kallo-prod-reminder-action-secret --data-file=-
# Grant roles/secretmanager.secretAccessor on both to the runtime and the
# deployer service accounts, like every other kallo-prod-* secret.
```

Without them the tick route answers 503 and no reminder is sent; nothing
else changes. The reminders also need the `20261104044856_add_meal_reminders`
and `20261104044900_meal_reminders_retention` migrations applied first.

## Sign in with Apple token revocation (optional until configured)

Apple requires apps that offer Sign in with Apple to revoke the user's tokens
when the account is deleted. After a native Apple sign-in the iOS app posts the
credential's authorization code to `POST /api/v1/auth/apple/token`; the server
exchanges it at `https://appleid.apple.com/auth/token`, seals the refresh token
with AES-256-GCM and stores it in `apple_auth_tokens`. Just before the auth user
is deleted, account deletion copies the sealed token into its own outbox,
`apple_token_revocations` (independent of RevenueCat erasure), and revokes it at
`https://appleid.apple.com/auth/revoke` once the account is gone. Failures retry
hourly (`.github/workflows/account-deletion-retry.yml`); after 10 attempts the
row is parked as `dead` with a logged error — fix the cause, then set its
`status` back to `pending` to retry. The ciphertext is wiped on completion.

Runtime env (code: `lib/infra/apple-auth/`, `lib/domain/apple-sign-in/`):

| Variable | Source | Value |
|---|---|---|
| `APPLE_SIGNIN_KEY_P8` | secret `kallo-prod-apple-signin-key-p8` | contents of `AuthKey_<KEY_ID>.p8` |
| `APPLE_TOKEN_ENCRYPTION_KEY` | secret `kallo-prod-apple-token-encryption-key` | 32 random bytes, base64 (`openssl rand -base64 32`) |
| `APPLE_SIGNIN_KEY_ID` | repository variable `APPLE_SIGNIN_KEY_ID` | the key's 10-character Key ID |
| `APPLE_TEAM_ID` | workflow literal | `ZNG57U88R5` |
| `APPLE_SIGNIN_CLIENT_ID` | workflow literal | `com.khoivo.nham` (native codes are minted for the bundle id) |

Setup, once:

1. Apple Developer → Certificates, Identifiers & Profiles → Identifiers →
   App ID `com.khoivo.nham`: confirm the **Sign in with Apple** capability is
   enabled (primary App ID).
2. Keys → **+** → name it, tick **Sign in with Apple**, Configure → primary
   App ID `com.khoivo.nham` → Save → Continue → Register. Download the `.p8`
   (Apple offers it exactly once) and note the Key ID.
3. `gcloud secrets create kallo-prod-apple-signin-key-p8 --data-file=AuthKey_<KEY_ID>.p8`
   and `openssl rand -base64 32 | tr -d '\n' | gcloud secrets create kallo-prod-apple-token-encryption-key --data-file=-`;
   grant both `roles/secretmanager.secretAccessor` to the runtime service
   account and to the deployer service account (the hourly retry job reads
   them).
4. Set the repository variable `APPLE_SIGNIN_KEY_ID`, then deploy.

Until both secrets exist the prod workflow simply does not mount them (the
"Detect optional Sign in with Apple secrets" step) and the route answers
`{ "stored": false }` — deploys keep working. Once they exist, a missing
`APPLE_SIGNIN_KEY_ID` fails the deploy early.

**Never rotate `APPLE_TOKEN_ENCRYPTION_KEY` in place**: stored tokens are sealed
under it (`v1:` prefix) and would stop opening, so deletion jobs holding them
would fail until the old key is restored, and park as `dead` after 10 hours. The Sign in with Apple
`.p8` can be rotated freely (a fresh client secret is minted per call).

**Limitation — Apple identities signed in on the web.** Sign in with Apple on
the web goes through Supabase's OAuth flow, which keeps Apple's tokens inside
Supabase Auth, out of Kallo's reach. Only identities signed in natively on iOS
are revoked on deletion.

## Required Google Cloud resources

Create or confirm these resources:

- Artifact Registry Docker repository
- Workload Identity Pool
- Workload Identity Provider for GitHub OIDC
- Deployer service account for GitHub Actions
- Runtime service account for Cloud Run revisions
- GCS bucket `kallo-prod-leases` for the deploy lease (`scripts/cloud-run/deploy-lease.sh`)
- GCS bucket `kallo-prod-card-search` for the card search artifact (see "Card
  search artifact")
- Secret Manager secrets:
  - `kallo-prod-database-url` — session-mode pooler URL (port 5432), used
    only for migrations and the deploy's own DB steps
  - `kallo-prod-database-url-tx` — the same URL on the transaction-mode port
    (6543); the running app reads this, with `DB_POOL_MAX=8` per instance
  - `kallo-prod-gemini-api-key`
  - `kallo-prod-analysis-guard-hash-secret`
  - `kallo-prod-origin-shared-secret`
  - `kallo-prod-supabase-service-role-key`
  - `kallo-prod-revenuecat-customer-delete-api-key`
  - `kallo-prod-revenuecat-rest-api-key`
  - `kallo-prod-revenuecat-webhook-secret`
  - `kallo-prod-cloudflare-email-api-token` (`CLOUDFLARE_EMAIL_API_TOKEN`; the
    account id comes from the `R2_ACCOUNT_ID` variable as `CLOUDFLARE_ACCOUNT_ID`)
  - `kallo-prod-resend-api-key` (`RESEND_API_KEY`, send-only; the fallback when
    Cloudflare refuses an email, see `docs/EMAIL.md`)
  - `kallo-prod-ses-access-key-id` and `kallo-prod-ses-secret-access-key`
    (`SES_ACCESS_KEY_ID`, `SES_SECRET_ACCESS_KEY`; the send-only IAM user for
    the Amazon SES fallback)
  - `kallo-prod-send-email-hook-secret`
  - `kallo-prod-apns-key-p8`
  - optional: `kallo-prod-apple-signin-key-p8` and
    `kallo-prod-apple-token-encryption-key` — mounted only when both exist
    (see "Sign in with Apple token revocation")
  - only for the Haiku trial: `kallo-prod-anthropic-api-key` (see "Meal
    pipeline model")
  - optional: `kallo-prod-reminder-tick-secret` and
    `kallo-prod-reminder-action-secret` — mounted only when both exist (see
    "Meal reminders")
  - optional: `kallo-prod-turnstile-secret-key` (`TURNSTILE_SECRET_KEY`) —
    mounted only when it exists, and then the `TURNSTILE_SITE_KEY` repo
    variable must be set too. `TURNSTILE_MODE` (repo variable, unset =
    `monitor`) stages enforcement; see `docs/PROD_DOMAIN_SETUP.md` §8
    "Cloudflare Turnstile"

The prod workflow creates `kallo-prod` on first deploy, so the service itself
does not need to be pre-created. All required secrets must exist before the
deploy is started (it is manual, `workflow_dispatch`); otherwise it stops during
pre-deploy validation.

## Card search artifact

Each prod deploy builds the card search artifact (`scripts/data/food-cards/search-artifact/`): the card catalog rows,
every card string's vector, and an HNSW index over them, so matching and manual ingredient search run
in the container instead of in Supabase. The builder fingerprints `food_cards` and the matchable
`vietnamese_food_composition` rows in Postgres (one small row back) and reuses the published build when the data,
the format, the search parameters and the builder's own code are unchanged;
otherwise it derives every card string from `food_cards` + `vietnamese_food_composition`, loads existing
embeddings from the bucket's embedding store (`f1/by-key/embeddings.json`, seeding from legacy
`food_card_texts` on the first run), embeds any new strings via Vertex (`gemini-embedding-001`),
builds the index on one thread (the same data always gives the same bytes), and runs a self-contained
parity gate before uploading anything: on 30 sampled queries (15 self queries + 15 pair blends) the index must
match exact search (recall@30 ≥ 0.97 on average, ≥ 0.8 for 90% of samples), every self query must retrieve
all rows linked to that string at similarity ≥ 0.999, and every hit's score must match `stringSimilarity`
within 1e-4. Every Postgres query runs in an explicit READ ONLY transaction.

Layout, all immutable (created with `ifGenerationMatch=0`), except the two pointers under `f1/by-key/`:

- `gs://kallo-prod-card-search/f1/<buildId>/{catalog.json,texts.f16,text-rows.json,index.usearch,manifest.json}`
- `gs://kallo-prod-card-search/f1/embeddings/<sha256>/{texts.json,vectors.f16}` — durable card-string embedding cache
- `gs://kallo-prod-card-search/f1/by-key/embeddings.json` — pointer to the latest embedding cache snapshot
- `gs://kallo-prod-card-search/f1/by-key/<key>.json` — which build serves a
  given (data fingerprint, spec) key; overwritten only by `--force`

The step prints `CARD_INDEX_URI=gs://kallo-prod-card-search/f1/<buildId>`,
exports it to the job, records it in the deploy record, and passes it to the
new revision, pinning that revision to that build. Builds are never deleted, so
an older revision can always load the build it was deployed with.

At runtime (`lib/ai/matching/cards/search-index/`) each container loads its
pinned build once, at boot: the catalog on the main thread, the vectors and
HNSW index in a worker thread, which self-tests the build before serving.
Matching and manual ingredient search then run in the container; while the build loads, after a
failure, or with no build pinned, retrieval degrades to the in-memory lexical card index
without querying Postgres vector tables. `/api/healthz` reports one word for it,
`"cardIndex":"disabled|loading|ready|failed"`, without changing its status
code. The deploy's smoke check requires a healthy `ready` answer within 60 s
(polling through `failed`: the app retries a failed load up to three times, on
the first request at least 2, 4 and 8 s after each failure, so the smoke check's
own polls start them) when the checked-out commit has the runtime, a build was
pinned, and the kill switch is not set; otherwise it smokes as before.

Retries start on requests, never on a timer: a serving container has CPU only
while a request is in flight, and a timer-started retry on an idle container
timed out every read and used up all three retries within minutes (2026-11-03
and 2026-11-05, on containers started by a crawler burst that then got no
traffic). A failure is a log line; only running out of retries goes to Sentry,
because only then does the container stay on lexical-only matching for the rest of its
life.

A new container loads the build **before it takes traffic**. Cloud Run gives a
starting container full CPU (plus the startup boost) and a serving one CPU only
while a request is in flight; measured 2026-10-15 on a throwaway service, a
load at that throttled CPU timed out every attempt and gave up, while the same
load at startup took ~7.5 s (inferred from the timings: a new container's first
metadata-server token takes ~3 s; then the catalog and the vectors load one after the other).
So the deploy sets an HTTP startup probe on
`/api/startupz` (when the checked-out commit has the route; an older commit
gets Cloud Run's default TCP probe, set explicitly), which answers 503 until
the build is ready, the index is disabled, the retries ran out, or 15 s passed
since the process started (`STARTUP_HOLD_MS`): a build that cannot load never
stops containers from starting, it only makes them start on the database
path. The probe gives up after 40 s, comfortably past that. `proxy.ts` lets
exactly that path through the origin lock (the probe cannot send the
Cloudflare secret); it answers with no body and reads only in-memory state.

**Local runs use a local build.** Without `CARD_INDEX_URI`, every `bun dev`
start, eval process and test run loads the ~4 MB catalog from the dev database
(and again every 30 minutes) and runs vector search there. Over October that
pushed the dev project past the Free plan's 5 GB egress. Build the index once
from the dev database with `bun card-index:local` (one ~130 MB read; it writes
`.cache/card-index/`, which is gitignored), then set
`CARD_INDEX_URI=file:///<absolute path to the checkout>/.cache/card-index` in
`.env.local`. Re-run it after `sync-cards.ts` or a card-embedding backfill
changes the dev cards. Nothing checks a local build against the database: it
is a snapshot, so until it is rebuilt local matching silently uses the old
names, facets and links, still returns removed cards, and misses new ones.
Rebuild before evaluating a card change. Prod's
builds in `gs://kallo-prod-card-search` don't fit the dev database, because
its card data and vectors differ (checked 2026-10-20).

What this costs: a request that arrives when no container is running waits for
the boot and the load (9.6–11.2 s measured on three cold starts, instead of
~1.5 s). The mobile app's launch warm-up ping (`ApiClient.warmup`) usually
starts that container while the user is still on the first screen. Warm
containers are unaffected, and a scale-out mostly is too: requests keep going
to the running container (80 at a time) until the new one is ready, so only
a container already at its limit makes them wait for the new one. Holding containers in startup a few
seconds longer bills that startup CPU. If a deploy's candidate hits the 15 s
hold without loading, it then loads at throttled CPU while the smoke check
polls, and the smoke check can fail the deploy: that is the intended hold on a
build that does not load, not a flake to retry around.

- **Rollback.** Moving traffic back to an older revision keeps that
  revision's build. Redeploying an older commit rebuilds from today's database
  if that commit has the builder; a commit without it gets `CARD_INDEX_URI=`
  (empty).
- **Card data changed outside a deploy** (`translate-usda`, `sync-cards.ts`,
  NIN scripts, SQL by hand): running containers keep their pinned build, so a
  new or renamed food is not searchable until a deploy rebuilds it (nutrition
  numbers and deletions apply at once: nutrition is read from Postgres per
  meal). `card-index-refresh.yml` closes the gap: nightly at 02:00 Vietnam
  time, and when `translate-usda.yml` finishes, it runs the serving commit's
  builder against today's data and, when the build differs from the one the
  serving revision is pinned to, dispatches
  the prod deploy of that same commit, never main's tip; the deploy waits for
  approval like any other. That deploy carries `expected_serving_sha`: after
  approval, under the lease, it stops before changing anything unless that
  commit still serves, so approving a stale refresh never rolls back a newer
  release. That check holds because the lease serializes prod deploys (a
  second one fails at once): the deploy runs the lease script from the
  workflow's own commit, not the checked-out one, since before 2026-10-15 the
  script reported a held lease as acquired. The refresh skips while a prod deploy is open, while traffic is
  split, and when the kill switch is on. Run it by hand after a data edit:
  `gh workflow run card-index-refresh.yml --ref main`.
- **Kill switch.** `CARD_INDEX_ENABLED=false` disables the vector search worker
  and puts every meal and manual search on in-memory lexical-only matching (no
  Postgres vector fallback). `--update-env-vars` merges, so it stays set across
  deploys until removed. A service update creates a revision from the service
  template, which after a failed smoke is the unpromoted candidate, so check
  where traffic is first:

  ```bash
  gcloud run services describe kallo-prod --region=asia-southeast1 \
    --format='table(status.traffic.revisionName,status.traffic.percent,status.latestCreatedRevisionName)'
  # Traffic on the latest created revision: update it in place.
  gcloud run services update kallo-prod --region=asia-southeast1 \
    --update-env-vars=CARD_INDEX_ENABLED=false
  # Traffic pinned to an older revision (last smoke failed): redeploy the
  # serving commit with the kill switch set instead, through the prod workflow.
  ```

  To turn it back on: `--remove-env-vars=CARD_INDEX_ENABLED`.

  Use it only as a last resort when the native vector worker itself is crashing
  or hanging, because disabling it drops semantic vector recall until re-enabled.
- **A hung worker.** A search gets at most 2 s; the worker is replaced after
  three searches in a row that had the full 2 s and still got no answer, spread
  over at least 2 s (one stall that times out several searches at once is not
  a hang). A successful answer, a late one included, starts the count over if
  it lands before the worker is replaced (an error answer does not): a worker
  that is overloaded but still answering is mostly left in place, since a new
  one would be no faster, and its meals wait the 2 s, then match on the word
  arms. A search cut short by its meal's deadline never counts, so
  if every meal reaching a hung worker already has under 2 s left, the worker
  is not replaced: those meals keep matching on the word arms until a meal with
  time left trips it, or the container recycles.
- **Replacing a worker** terminates its thread, but a thread stuck inside
  native index code cannot be interrupted: it keeps its CPU and its copy of the
  index in memory until that call returns, or until the container recycles,
  while the new worker loads beside it. Repeated replacements can leave several
  such threads. If `[card-index] search worker failed` keeps appearing in the
  logs, set the kill switch (above) rather than wait it out: the revision it
  creates starts on fresh containers.

One-time setup (uniform bucket-level access is required for the IAM
condition; once the bucket has a conditional binding, gcloud refuses
unconditional ones unless they say `--condition=None`):

```bash
gcloud storage buckets create gs://kallo-prod-card-search \
  --project="$GCP_PROJECT_ID" \
  --location=asia-southeast1 \
  --uniform-bucket-level-access

# Deployer: create new objects and read them; overwrite only the by-key pointers.
gcloud storage buckets add-iam-policy-binding gs://kallo-prod-card-search \
  --member="serviceAccount:$GCP_DEPLOYER_SERVICE_ACCOUNT" \
  --role="roles/storage.objectCreator" --condition=None
gcloud storage buckets add-iam-policy-binding gs://kallo-prod-card-search \
  --member="serviceAccount:$GCP_DEPLOYER_SERVICE_ACCOUNT" \
  --role="roles/storage.objectViewer" --condition=None
gcloud storage buckets add-iam-policy-binding gs://kallo-prod-card-search \
  --member="serviceAccount:$GCP_DEPLOYER_SERVICE_ACCOUNT" \
  --role="roles/storage.objectUser" \
  --condition='title=card-search-pointers,expression=resource.name.startsWith("projects/_/buckets/kallo-prod-card-search/objects/f1/by-key/")'

# Runtime: read only.
gcloud storage buckets add-iam-policy-binding gs://kallo-prod-card-search \
  --member="serviceAccount:$GCP_RUNTIME_SERVICE_ACCOUNT" \
  --role="roles/storage.objectViewer" --condition=None
```

Rebuild by hand (read-only against the database; needs the deployer's or an
owner's gcloud login):

```bash
# Build and gate without uploading:
DATABASE_URL=... bun scripts/data/food-cards/search-artifact/build-search-artifact.ts --dry-run --out /tmp/card-artifact
# Publish, replacing the build for the current key (reuses cached vectors from
# f1/by-key/embeddings.json; changing EMBEDDING_MODEL in spec.ts automatically
# discards the old-model cache and re-embeds all strings):
DATABASE_URL=... bun scripts/data/food-cards/search-artifact/build-search-artifact.ts --bucket kallo-prod-card-search --force
```

## Single-call meal analysis

The `meal_pipeline_v3` row in `public.feature_flags` selects typed meals for the single-call pipeline (`lib/ai/pipeline/single-call/`, ADR 0040). The seed enrolls 50% of user buckets. Changes in the admin `/rollouts` page take up to 30 seconds to reach each instance. The remaining users run the grounded pipeline.

The same row holds `reader_config`. Founders can choose the first Claude 5.5 model (Opus, Sonnet or Haiku), effort (low or medium) and prompt caching (off, five minutes or one hour). Null or invalid settings use Opus, low effort and one hour. Each request keeps its selection through retries. Offline captures use the anonymous rollout decision, so they use v3 at 100% and v2 during a partial rollout. The full prompt, named output fields and Haiku identity checks stay fixed. Apply the additive migration before serving the new reader.

`SINGLE_CALL_PIPELINE_ENABLED=false` bypasses the database and forces the grounded pipeline. If the table or row is absent or the query fails, the environment alone decides (single call by default). The deploy mounts the Anthropic key whenever the repository variable is not `false`. A missing or unreadable key then fails the deploy before it starts.

Provider failures try the selected model on Vertex AI after the Claude API. Only Opus also falls back to Sonnet 5.5 before the stable Gemini fallback.

To turn it off, `gh variable set SINGLE_CALL_PIPELINE_ENABLED --body false` and deploy. For an immediate rollback without a deploy, `gcloud run services update <service> --update-env-vars SINGLE_CALL_PIPELINE_ENABLED=false`; the next deploy keeps whatever the repository variable says. With it off, meals run the grounded pipeline, the plain read and the hold described below.

## Meal pipeline model

The repository variable `PIPELINE_MODEL_PROFILE` picks the models both meal
analysis calls run on (`lib/ai/pipeline/config/model-profile.ts`). Unset
deploys `stable` (Gemini flash-lite). `haiku` runs both calls on Claude Haiku
5.5 through a per-call waterfall, so an Anthropic outage or an empty credit
balance degrades instead of failing meals:

1. Haiku on the Claude API (`ANTHROPIC_API_KEY`).
2. Haiku on Vertex AI, when the app runs with `AI_PROVIDER=vertex`. It signs in
   as the Cloud Run identity and bills to the Google Cloud project at Google's
   rate. Only API failures reach it; a bad answer goes straight to step 3.
   The model answers on the `global` endpoint only, and it needs quota: the
   project's `global_online_prediction_requests_per_base_model` limit for base
   model `anthropic-claude-haiku` starts at none (a call returns 429), so ask
   for an increase under IAM & Admin > Quotas (requests, input tokens and
   output tokens per minute). Until then step 3 takes over. Requests filed
   through the Cloud Quotas API on 2026-11-07 were denied within seconds, even
   at 20 a minute, so check Model Garden access or go through Google support.
3. The stable Gemini model.

To start the trial:

1. `printf %s "$KEY" | gcloud secrets create kallo-prod-anthropic-api-key --data-file=-`
   and grant `roles/secretmanager.secretAccessor` to the runtime and deployer
   service accounts.
2. `gh variable set PIPELINE_MODEL_PROFILE --body haiku`, then deploy.

To stop it, `gh variable delete PIPELINE_MODEL_PROFILE` and deploy. The secret is
mounted while the variable is `haiku` or the single-call analysis is on (see
above); with either and the secret missing or unreadable, the deploy fails before
it starts.

Nutrition photo scans (`lib/ai/pipeline/estimator/nutrition-photo/`) use the
same three-step waterfall with `claude-sonnet-5-5` (Sonnet on the Claude API →
Vertex Sonnet → `gemini-3.1-flash-lite` at `MINIMAL` thinking). Scans use the
same key mounted under either condition above. Without it, scans fall
through to Gemini without failing.

## Recommended naming

Use names close to these so the guide and workflows stay easy to map:

| Resource | Suggested name |
| --- | --- |
| Artifact Registry repo | `kallo` |
| Workload Identity Pool | `github-actions` |
| Workload Identity Provider | `github` |
| Deployer service account | `github-deployer` |
| Runtime service account | `cloud-run-runtime` |
| Production Cloud Run service | `kallo-prod` |
| Deploy lease bucket | `kallo-prod-leases` |

## Required APIs

Enable these APIs in the target project:

```bash
gcloud services enable \
  aiplatform.googleapis.com \
  artifactregistry.googleapis.com \
  iam.googleapis.com \
  iamcredentials.googleapis.com \
  run.googleapis.com \
  secretmanager.googleapis.com
```

## Bootstrap shell variables

Set these once in your shell before running the setup commands below:

```bash
export GCP_PROJECT_ID="your-project-id"
export GCP_PROJECT_NUMBER="your-project-number"
# Singapore, next to the Supabase database. The Artifact Registry repo and
# kallo-prod both live here (moved from Bangkok, asia-southeast3, 2026-11-05).
export GCP_REGION="asia-southeast1"
export GCP_ARTIFACT_REPO="kallo"
export GCP_WIF_POOL_ID="github-actions"
export GCP_WIF_PROVIDER_ID="github"
export GCP_DEPLOYER_SA_ID="github-deployer"
export GCP_RUNTIME_SA_ID="cloud-run-runtime"
export GITHUB_REPOSITORY="VoMinhKhoii/Kallo"
```

## 1. Create Artifact Registry

```bash
gcloud artifacts repositories create "$GCP_ARTIFACT_REPO" \
  --repository-format=docker \
  --location="$GCP_REGION" \
  --description="Kallo Cloud Run images"
```

### Image retention

Every `main` commit pushes a ~100 MB image (~30 MB of new layers), so without a
policy the repo only grows (it reached 29 GB / 977 images by 2026-09). The
cleanup policy lives in `scripts/cloud-run/artifact-cleanup-policy.json`:

- **Delete** any image older than 14 days, unless a keep rule matches
  (keep rules always win).
- **Keep** the 30 newest images, anything tagged `prod-*` until 60 days after it was built (the prod
  workflow adds `prod-<sha>` before migrating, so recent releases stay
  redeployable), and anything tagged `keep-*` indefinitely (manual pins).

Deploying a never-deployed `main` SHA that is older than 14 days and outside the
30 newest may fail at "Pre-deploy validation" — ship it as a new `main` commit instead. Serving Cloud
Run revisions are unaffected by deletions (Cloud Run keeps its own copy of a
serving revision's image).

```bash
gcloud artifacts repositories set-cleanup-policies "$GCP_ARTIFACT_REPO" \
  --location="$GCP_REGION" \
  --policy=scripts/cloud-run/artifact-cleanup-policy.json \
  --no-dry-run   # --dry-run logs would-be deletions (needs AR Data Write audit logs)
```

`--no-dry-run` is required: a repo left in dry-run deletes nothing. The Bangkok
repo sat in dry-run from 2026-09 to 2026-11 and grew to 36 GB / 1,178 images.
Check with `gcloud artifacts repositories describe "$GCP_ARTIFACT_REPO"
--location="$GCP_REGION" --format='value(cleanupPolicyDryRun)'` (empty = live).

## 2. Create service accounts

```bash
gcloud iam service-accounts create "$GCP_DEPLOYER_SA_ID" \
  --display-name="GitHub Actions deployer"

gcloud iam service-accounts create "$GCP_RUNTIME_SA_ID" \
  --display-name="Cloud Run runtime"
```

Resolve the full emails:

```bash
export GCP_DEPLOYER_SERVICE_ACCOUNT="$GCP_DEPLOYER_SA_ID@$GCP_PROJECT_ID.iam.gserviceaccount.com"
export GCP_RUNTIME_SERVICE_ACCOUNT="$GCP_RUNTIME_SA_ID@$GCP_PROJECT_ID.iam.gserviceaccount.com"
```

## 3. Grant IAM roles

### Deployer service account

The deployer must be able to push images, create/update/delete Cloud Run
services, attach the runtime service account, access Secret Manager for
pre-deploy validation and database reset operations, and call Vertex AI — the
"Build card search artifact" deploy step embeds new card strings via Vertex AI
(`AI_PROVIDER=vertex`) under the deployer's own ADC.

```bash
gcloud projects add-iam-policy-binding "$GCP_PROJECT_ID" \
  --member="serviceAccount:$GCP_DEPLOYER_SERVICE_ACCOUNT" \
  --role="roles/run.admin"

gcloud projects add-iam-policy-binding "$GCP_PROJECT_ID" \
  --member="serviceAccount:$GCP_DEPLOYER_SERVICE_ACCOUNT" \
  --role="roles/artifactregistry.writer"

gcloud projects add-iam-policy-binding "$GCP_PROJECT_ID" \
  --member="serviceAccount:$GCP_DEPLOYER_SERVICE_ACCOUNT" \
  --role="roles/secretmanager.secretAccessor"

gcloud projects add-iam-policy-binding "$GCP_PROJECT_ID" \
  --member="serviceAccount:$GCP_DEPLOYER_SERVICE_ACCOUNT" \
  --role="roles/aiplatform.user"

gcloud iam service-accounts add-iam-policy-binding \
  "$GCP_RUNTIME_SERVICE_ACCOUNT" \
  --member="serviceAccount:$GCP_DEPLOYER_SERVICE_ACCOUNT" \
  --role="roles/iam.serviceAccountUser"
```

### Runtime service account

The app reads runtime secrets from Secret Manager-backed Cloud Run env
configuration, and calls Vertex AI through Application Default Credentials
when `AI_PROVIDER=vertex` (the default for deployed environments — see the
"Vertex AI provider" section below).

```bash
gcloud projects add-iam-policy-binding "$GCP_PROJECT_ID" \
  --member="serviceAccount:$GCP_RUNTIME_SERVICE_ACCOUNT" \
  --role="roles/secretmanager.secretAccessor"

gcloud projects add-iam-policy-binding "$GCP_PROJECT_ID" \
  --member="serviceAccount:$GCP_RUNTIME_SERVICE_ACCOUNT" \
  --role="roles/aiplatform.user"
```

## 4. Create Secret Manager secrets

Create the secrets if they do not exist:

```bash
printf '%s' 'postgres://...' | gcloud secrets create kallo-prod-database-url \
  --data-file=-

# The app's own URL: the same one on the pooler's transaction-mode port, so
# many app connections share a few real ones. Migrations keep the 5432 URL.
gcloud secrets versions access latest --secret=kallo-prod-database-url \
  | sed -E 's#(pooler\.supabase\.com):5432/#\1:6543/#' \
  | gcloud secrets create kallo-prod-database-url-tx --data-file=-

printf '%s' 'your-gemini-api-key' | gcloud secrets create kallo-prod-gemini-api-key \
  --data-file=-

printf '%s' 'your-prod-service-role-key' | gcloud secrets create \
  kallo-prod-supabase-service-role-key --data-file=-

# R2 API token for the kallo-prod-* buckets (docs/STORAGE.md).
 printf '%s' 'r2-access-key-id' | gcloud secrets create \
  kallo-prod-r2-access-key-id --data-file=-
 printf '%s' 'r2-secret-access-key' | gcloud secrets create \
  kallo-prod-r2-secret-access-key --data-file=-
# Read-only Cloudflare token (Account Analytics: Read) for the R2 free-tier cap.
 printf '%s' 'cloudflare-analytics-token' | gcloud secrets create \
  kallo-prod-cloudflare-analytics-token --data-file=-

printf '%s' 'your-revenuecat-v2-customer-key' | gcloud secrets create \
  kallo-prod-revenuecat-customer-delete-api-key --data-file=-
printf '%s' 'your-revenuecat-v1-app-key' | gcloud secrets create \
  kallo-prod-revenuecat-rest-api-key --data-file=-
printf '%s' 'your-random-webhook-authorization-secret' | gcloud secrets create \
  kallo-prod-revenuecat-webhook-secret --data-file=-

# Outbound email. The Cloudflare token (Account · Email Sending · Edit only) is
# created in the Cloudflare dashboard (docs/PROD_DOMAIN_SETUP.md §7b); the hook
# secret is generated by Supabase (Authentication → Hooks → Send Email) and
# must be stored verbatim, including its "v1,whsec_" prefix.
# Prefix these with a space (or `set +o history`) so the real secret value
# doesn't land in your shell history.
 printf '%s' 'your-cloudflare-email-token' | gcloud secrets create \
  kallo-prod-cloudflare-email-api-token --data-file=-
 printf '%s' 'v1,whsec_...' | gcloud secrets create \
  kallo-prod-send-email-hook-secret --data-file=-
```

If the secrets already exist, add a new version instead:

```bash
printf '%s' 'postgres://...' | gcloud secrets versions add \
  kallo-prod-database-url \
  --data-file=-

printf '%s' 'your-gemini-api-key' | gcloud secrets versions add \
  kallo-prod-gemini-api-key \
  --data-file=-
```

## 5. Create Workload Identity Federation

Create the pool:

```bash
gcloud iam workload-identity-pools create "$GCP_WIF_POOL_ID" \
  --project="$GCP_PROJECT_ID" \
  --location="global" \
  --display-name="GitHub Actions"
```

Create the GitHub OIDC provider:

```bash
gcloud iam workload-identity-pools providers create-oidc \
  "$GCP_WIF_PROVIDER_ID" \
  --project="$GCP_PROJECT_ID" \
  --location="global" \
  --workload-identity-pool="$GCP_WIF_POOL_ID" \
  --display-name="GitHub" \
  --issuer-uri="https://token.actions.githubusercontent.com" \
  --attribute-mapping="google.subject=assertion.sub,attribute.repository=assertion.repository,attribute.repository_owner=assertion.repository_owner,attribute.ref=assertion.ref" \
  --attribute-condition="attribute.repository == '$GITHUB_REPOSITORY'"
```

Bind the GitHub repo principal set to the deployer service account:

```bash
gcloud iam service-accounts add-iam-policy-binding \
  "$GCP_DEPLOYER_SERVICE_ACCOUNT" \
  --project="$GCP_PROJECT_ID" \
  --role="roles/iam.workloadIdentityUser" \
  --member="principalSet://iam.googleapis.com/projects/$GCP_PROJECT_NUMBER/locations/global/workloadIdentityPools/$GCP_WIF_POOL_ID/attribute.repository/$GITHUB_REPOSITORY"
```

### WIF notes

- This setup restricts token exchange to this repository.
- The prod deploy further requires the GitHub `Production` environment's
  approval, and runs only for a `main` SHA with a green CI run.

## 6. Add GitHub repository variables

In **GitHub → Settings → Secrets and variables → Actions → Variables**, add:

| Variable | Purpose |
| --- | --- |
| `GCP_PROJECT_ID` | Google Cloud project ID |
| `GCP_PROJECT_NUMBER` | Google Cloud project number |
| `GCP_REGION` | Cloud Run and Artifact Registry region |
| `GCP_ARTIFACT_REPO` | Artifact Registry Docker repo name |
| `GCP_WIF_PROVIDER` | Full WIF provider resource path |
| `GCP_DEPLOYER_SERVICE_ACCOUNT` | Full deployer SA email |
| `GCP_RUNTIME_SERVICE_ACCOUNT` | Full runtime SA email |
| `REVENUECAT_PROJECT_ID` | RevenueCat project ID used for customer erasure |
| `REVENUECAT_ALLOWED_APP_IDS` | Comma-separated production RevenueCat app IDs |
| `REVENUECAT_WEB_API_KEY` | Client-public RevenueCat Web SDK key (Paddle-backed checkout); blank until web billing is configured |
| `REVENUECAT_INFER_MISSING_EVENT_ENVIRONMENT` | Keep `false` until the production webhook is environment-filtered and verified |
| `BILLING_ENFORCEMENT_ENABLED` | Keep `false` through dark launch and sandbox validation; turn on only after the welcome-premium migration has applied |
| `BILLING_PURCHASES_ENABLED` | Keep `false` through dark launch; independent new-checkout kill-switch |
| `BILLING_SANDBOX_USER_IDS` | Dedicated App Review account UUIDs only; blank for normal production users |
| `NEXT_PUBLIC_SUPABASE_URL` | Public Supabase URL baked into the image |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Public Supabase anon key baked into the image |
| `NEXT_PUBLIC_SENTRY_DSN` | Optional. Sentry DSN baked into the CI image; empty → error reporting off (`docs/MONITORING.md`) |
| `NEXT_PUBLIC_POSTHOG_KEY` | Optional. PostHog project key baked into the CI image; empty → analytics off |
| `NEXT_PUBLIC_AVATAR_BASE_URL` | Public origin of the avatars R2 bucket (`https://media.kallo.fit`), baked into the CI image for avatar URLs and the CSP (`docs/STORAGE.md`) |
| `R2_ACCOUNT_ID` | Cloudflare account id: the R2 S3 endpoint at runtime, and the presign origin in the CSP at build |
| `SENTRY_ORG` / `SENTRY_PROJECT` | Optional. Source-map upload target, used only when the `SENTRY_AUTH_TOKEN` secret is set |
| `GCS_PROD_LEASE_BUCKET` | GCS bucket holding the deploy lease (`prod/lease.json`) |

`GCP_WIF_PROVIDER` must be the full resource name:

```text
projects/<project-number>/locations/global/workloadIdentityPools/<pool-id>/providers/<provider-id>
```

No GitHub secret is required for Google auth in this deploy path. WIF handles
authentication, and runtime secrets stay in Secret Manager.

## 7. Public config rule

`NEXT_PUBLIC_SUPABASE_URL` and
`NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` are **build-time inputs** for the CI
image that `kallo-prod` deploys.

That means:

- changing them requires a new CI image build
- changing Cloud Run runtime env vars later will not fix stale client bundle
  config

## 8. Cloud Run defaults used by the workflows

### Production service: `kallo-prod`

- CPU: `2` (`--cpu=2`), request-based billing (`--cpu-throttling`)
- Memory: `2Gi`
- Concurrency: `80`
- Timeout: `60`
- Min instances: `0`
- Max instances: `20`
- Public ingress, sealed by the Cloudflare origin lock
- Secret-backed runtime env:
  - `DATABASE_URL`
  - `GEMINI_API_KEY`
  - `ANALYSIS_GUARD_HASH_SECRET`
  - `ORIGIN_SHARED_SECRET`
  - `SUPABASE_SERVICE_ROLE_KEY`
  - `REVENUECAT_CUSTOMER_DELETE_API_KEY`
  - `REVENUECAT_REST_API_KEY`
  - `REVENUECAT_WEBHOOK_SECRET`
  - `APNS_KEY_P8`
  - `APPLE_SIGNIN_KEY_P8`, `APPLE_TOKEN_ENCRYPTION_KEY` (optional, only once
    both secrets exist)
- Plain runtime env includes the production billing boundary, RevenueCat app
  allowlist/project/public web key, and the explicit dark-launch controls.

**CPU and cost.** The service has two vCPUs and request-based billing
(`--cpu=2 --cpu-throttling`). The second vCPU lets image encodes and index
workers run alongside Node: concurrent resizes on one vCPU delayed static and
RSC requests by up to 1.38 s in December 2026. Keep concurrency at 80 until a
load test shows whether earlier scale-out justifies additional cold starts.

Cloud Run
[bills](https://cloud.google.com/run/docs/configuring/billing-settings) CPU and
memory only while an instance starts, handles requests or shuts down, and gives
it almost no CPU between requests. From 2026-12-14 to this change the service
ran with `--no-cpu-throttling`, which bills an instance from startup to
termination. The reminder tick every 15 minutes and ordinary traffic kept one
instance up all day, so billed time went from about 760 to 86,570 seconds a day,
about $119 a month at list price for 0.3% mean CPU use.

What throttling costs: garbage collection and signing-key refreshes stall
between requests. With one throttled vCPU, `gc-pause` lines of 50 ms or more had
a median of 694 ms, against 72 ms with two unthrottled ones, and app latency p99
was 808 ms against 540 ms. Two throttled vCPUs have not been measured. After a
deploy compare both, and signing-key timeouts, with the previous revision.
Always pass the flag: a deploy that omits it keeps the service's current
setting. To allocate CPU between requests again, deploy with
`--no-cpu-throttling`.

**Post-response work (`after()`) is best-effort here.** Cloud Run only
guarantees CPU while a request is in flight, so work scheduled with Next's
`after()` may run slowly once the response is sent, and is lost if the instance
scales down first. Today that covers the push fan-out (`lib/domain/notifications/`
`with-notifications.ts` and `push.ts`), the late row write of a kept
nutrition-label scan, and the scan's link to its meal from
`/api/v1/nutrition-label/log` (`lib/domain/nutrition/label-images/`). All of
it is acceptable to lose: the notification row is already committed, and a
lost label-scan write only costs eval data (a late write cut off between the
upload and the row can leave a photo with no row, under the owner's prefix
where account deletion still purges it). Anything that must not be lost
belongs before the response or in an outbox, not in `after()`.

### Vertex AI provider

The production service calls Gemini through **Vertex AI** via Application
Default Credentials. Local dev and the helper scripts in
`scripts/` continue to use the Google AI Studio API key from `GEMINI_API_KEY`.

The selection is controlled by `AI_PROVIDER` in `lib/ai/provider/client.ts:resolveGeminiProvider`:

| `AI_PROVIDER` | Auth | Required env |
| --- | --- | --- |
| unset or `ai-studio` | API key | `GEMINI_API_KEY` |
| `vertex` | ADC (service account on Cloud Run) | `GOOGLE_CLOUD_PROJECT`, `GOOGLE_CLOUD_LOCATION` (optional `GOOGLE_CLOUD_EMBEDDING_LOCATION`) |

Prerequisites the Cloud Run service account needs **before** flipping
`AI_PROVIDER=vertex`:

1. Vertex AI API enabled on the project: `gcloud services enable aiplatform.googleapis.com`.
2. `roles/aiplatform.user` granted to the runtime service account (see
   "Runtime service account" above).
3. `GOOGLE_CLOUD_LOCATION=global`. `gemini-3.1-flash-lite` is currently only
   published on the `global` endpoint, so no regional endpoint would serve it
   whatever region we picked. Using `global` also avoids per-region
   model-availability skew across our STABLE models (`gemini-3.1-flash-lite`,
   `gemini-2.5-flash-lite`, `gemini-embedding-001`). For the record, Cloud Run
   itself runs **prod in `asia-southeast1` (Singapore)**, co-located with the
   Supabase database, and so is the Artifact Registry — see
   `docs/PROD_DOMAIN_SETUP.md`.
4. `GOOGLE_CLOUD_EMBEDDING_LOCATION=asia-southeast1` (optional; defaults to
   `GOOGLE_CLOUD_LOCATION`). Query embeddings (`gemini-embedding-001`) use their
   own client on this location. Measured 2026-10-08: 0.27–0.49 s per warm call
   in `asia-southeast1` vs 0.57–1.67 s on `global`, with identical vectors
   (cosine 1.000000), so embeddings stored from `global` stay valid.

Rollback is a single env-var flip: set `AI_PROVIDER=ai-studio` on the Cloud Run
service and redeploy (or `gcloud run services update --update-env-vars`). The
`GEMINI_API_KEY` secret is intentionally retained in `--set-secrets` so this
fallback works without re-issuing the secret.

## 9. Workflow map

| Workflow | Purpose |
| --- | --- |
| `CI` | Validate the repo and build the image on every PR; on `main`, push the SHA-tagged image |
| `Cloud Run Prod` | Manual prod deploy: lease, migrations, no-traffic candidate, smoke check, SEO crawl check, promote |
| `Card Index Refresh` | Nightly: redeploy the serving commit when the card data has moved past its search index |
| `Translate USDA rows` | Manual USDA translation backfill into the prod DB, holding the deploy lease |
| `Account deletion retry` | Retry account deletions that failed part-way |

## 10. Manual operations

Find the image digest for a known commit SHA:

```bash
export IMAGE_TAG="$GCP_REGION-docker.pkg.dev/$GCP_PROJECT_ID/$GCP_ARTIFACT_REPO/kallo:<commit-sha>"
gcloud artifacts docker images describe "$IMAGE_TAG" \
  --format='value(image_summary.digest)'
```

Inspect current prod traffic:

```bash
gcloud run services describe kallo-prod \
  --region=asia-southeast1 \
  --format='table(status.traffic.revisionName,status.traffic.percent)'
```

### Meal analyzer rollback

The precise meal analyzer runs the grounded pipeline on every revision that includes this change. If a deployment regresses analysis, restore traffic to the last known good revision of the affected service. Verify the traffic split and a new analysis trace. The Claude → Vertex Claude → Gemini fallback remains per provider call and does not restart meal analysis. Keep the existing provider configuration when rolling back an application regression.

List production revisions for rollback selection

```bash
gcloud run revisions list \
  --region=asia-southeast1 \
  --service=kallo-prod
```

## 11. Manual verification checklist

Run these after setup:

1. Open a same-repo PR and confirm CI builds the container image but does not
   push it (only `main` pushes).
2. Merge a known-good change to `main`, dispatch `Cloud Run Prod` for its SHA,
   and confirm:
   - the workflow acquires the deploy lease
   - pending migrations apply and `assert-migrations-applied` passes
   - the no-traffic candidate passes the smoke check and the SEO crawl check
     before traffic moves
   - `https://kallo.fit/api/healthz` returns the expected health JSON

## Structured pipeline trace capture

`TRACE_LOG_ENABLED` defaults to **on**. It controls both stdout trace emission
and the Cloudflare D1 copy (`kallo-trace-ingest`). `PIPELINE_TRACE_ENABLED`
only registers `prompt_versions` rows for trace correlation; legacy Postgres
writes to `pipeline_stage_logs` and `pipeline_llm_calls` are retired. Do **not**
set `TRACE_LOG_ENABLED=false` expecting a Postgres fallback — turning it off
drops all stage and LLM detail (only `pipeline_requests` summaries and
`analysis_model_budget_events` remain). No Cloud Logging API call or credential
is needed by the writer; Cloud Run collects its single-line structured stdout
JSON.

Entries have `severity=INFO`, `message=kallo_trace_v1` and
`jsonPayload.kind=kallo_trace_v1`. Event types are `request`, `stage`, `llm` and
`final`, correlated only by `requestId`. The attempt hook shared with budget
accounting emits one LLM event per completed attempt, including Claude schema
retries and Gemini fallbacks, with all usage counters and raw answer text.
No additional prompt/version DB read is introduced. A prompt-version ID can
be NULL when its registration has not resolved before the model answers.

For an event fitting 200,000 bytes including its envelope/newline, fields are
inline. Larger events put the serialized payload in ordered `payload` string
parts: group by `eventId`, order by the one-based `part`, require all `parts`,
concatenate, then JSON-parse. All parts share `seq` and `type`. Boundaries
preserve Unicode surrogate pairs. Total serialized output is capped at
2,000,000 bytes per request; `truncated=true` marks bounded traversal or a
missing payload after that cap. Serialization and writes are synchronous and
bounded, never awaited. A blocked or failed stdout write stops only the stdout
copy for that request. The D1 sender continues receiving redacted events within
the same byte limits. The request's `trace_logged` flag still describes stdout
capture alone. Neither destination waits for the other or retries. Downstream
readers (admin.kallo.fit) read Cloudflare D1 first and fall back to Cloud
Logging for incomplete captures.

Payload filtering drops user IDs, user-context objects, email/image/credential
fields, email-like text, URLs and data URLs. Images and signed URLs never belong
in trace logs. Raw meal text and model answers remain sensitive operator data.
JSON response strings receive the same bounded recursive key filtering as
structured payloads. Malformed responses containing sensitive key-value text
are redacted in full; oversized response strings are omitted before parsing.
The deployment operator must provision a **dedicated Logging bucket**
(`kallo-traces`, global, kept 3,650 days since 2026-11-27), a sink filtered on
`jsonPayload.kind="kallo_trace_v1"`, an exclusion with that same filter on
`_Default`, and restricted sink-writer/reader IAM. Verify both routing and
retention before relying on them. This code does not create or verify those
resources and emits even when they are absent.
Account deletion cascades the Postgres request row; Logging entries have no
user ID and expire under the bucket policy, without per-entry deletion.

### Copy to Cloudflare D1

Each serialized trace line goes independently to the `kallo-trace-ingest` Worker
(kallo-aws-analytics repo, `trace-ingest/`), which keeps it in the
`kallo-traces` D1 database for admin.kallo.fit, with no scheduled deletion (owner,
2026-11-27). The privacy policy states this retention, sections 5 and 7, so change
both together. Same lines, same redaction, no user ID. It is on
when both `TRACE_INGEST_URL` (repo variable, the Worker's `/v1/events` URL) and
`TRACE_INGEST_SECRET` (Secret Manager `kallo-prod-trace-ingest-secret`, the
same value as the Worker's `wrangler secret`) are set; the prod workflow mounts
the secret only when the variable is set, and fails the deploy if the secret is
then unreadable.

The sender (`lib/ai/pipeline/telemetry/cloud-trace/ingest-sink.ts`) never
blocks or fails an analysis: it queues, keeps one POST per request in flight
with later lines batched behind it, bounds each POST at 3 s, and on any failure
logs `[trace-ingest] dropped trace <id>` once and drops the rest of that trace.
No retries. In prod, CPU is throttled once a response ends, so lines still
queued then (usually only the `final` event) can stall until the next request
or be lost. The dashboard then falls back to the stdout copy, and the final
status lives in `pipeline_requests` anyway.

Nutrition reads no longer start a full-table warm automatically. A cold
candidate-ID batch performs one scoped nutrition query and primes those rows;
repeat IDs need no nutrition query. New candidate sets still cost a scoped
query. Inedible and fresh-candidate reads keep their existing behavior. Validate
production query counts/bytes and cold-start latency after rollout; synthetic
query-delay tests do not estimate cross-region latency.

### Circle feed latency

`GET /api/v1/chat-groups/[groupId]/feed` includes a `Server-Timing` header and
emits one structured `circle_feed_timing_v1` log with `status` and `stagesMs`:
`auth`, `access`, `marker`, `page`, `enrichment` (batched hearts/replies), and
`read` (the read-marker write). Pagination omits `marker`/`read`; an empty
first page omits `read`. Failed requests retain completed/failed stage timings.
These durations include database connection/pool waits; they do not measure
the phone's network, rendering, proxy work, or container startup before the
handler runs. Logs contain no user/group/share ids, tokens or meal content.
`access` and `marker` now overlap (the marker's query independently enforces
viewer visibility); both complete before `page`. Do not sum these stages as
wall-clock latency. The initial switcher no longer fetches the ambient
today-only wall: its existing 30-second read-marker poll already supplies the
newest friend share time. No database schema or pool-size change is required;
production still uses the configured larger transaction-pooler pool, while
the default local pool is two connections. This optimization has only been
exercised locally, not on production.

Read them with the same deployment project used above:

```bash
gcloud logging read \
  'resource.type="cloud_run_revision" AND resource.labels.service_name="kallo-prod" AND jsonPayload.kind="circle_feed_timing_v1"' \
  --project="${GCP_PROJECT_ID}" --freshness=24h --limit=100 --format=json
```

Use these stage timings to locate a slow uncached feed before changing SQL or
instance scaling; the mobile cache does not make the server's first read faster.

## 12. Known boundaries of the current setup

- There is no pre-merge deployment lane: changes are verified locally and in CI,
  then deployed to prod.
- `kallo-prod` is reached through Cloudflare, which adds the origin secret the
  app checks (`docs/PROD_DOMAIN_SETUP.md`).
