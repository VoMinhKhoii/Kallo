# Database Architecture

## Stack

- **Database**: Supabase (PostgreSQL)
- **ORM**: Drizzle ORM (`drizzle-orm/postgres-js`)
- **Migration tool**: `drizzle-kit generate` → Supabase CLI applies

## Bounded Source of Truth

This project enforces a two-domain model. Do not mix responsibilities.

### Domain A — Application Data Shape (Drizzle owns this)

`lib/infra/db/schema.ts` is the single source of truth for:
- Tables, columns, types, defaults
- Foreign keys, indexes
- CHECK constraints (via Drizzle's `check()` API)

**Workflow when schema changes:**
1. Edit `lib/infra/db/schema.ts`
2. Run `bunx drizzle-kit generate` → outputs a new timestamped SQL file to `supabase/migrations/`
3. Rename the generated file to match a real Supabase timestamp if needed (see Naming Convention below)
4. Apply it to dev with `bun dbr:push` (an agent may, only while the checkout is linked to the dev project, `AGENTS.md` §1); production gets it through the prod deploy

Never hand-write DDL for tables/columns. Never add CHECK constraints directly in SQL files.

**New table → decide its export fate.** Every table must appear in
`EXPORT_COVERAGE` (`lib/domain/account-export/coverage.ts`) as either exported
(with the key it lands under in the user's "Export my data" file) or excluded
with a stated reason. `coverage.test.ts` introspects this schema and fails on
any table left out, loudest for tables with a user-linked column (`user_id`,
`actor_id`, `recipient_id`, …). **New column → same decision.** For every
exported table, `column-coverage.test.ts` changes each column's value in turn
and fails if the export document doesn't change and the column is not listed in
that table's `excludedColumns` with a reason. So a column added to a table the
export picks field by field (profile, friendships, invites…) must be added to
its loader or excluded on purpose. Either way, update the `DataExport` OpenAPI
schema (`lib/api/openapi/export-shapes.ts`) with it; `export-shapes.test.ts`
checks a built export against that schema.

### Destructive migration rule

A migration reaches the prod database while the previous revision is still
serving. Nothing blocks a destructive one — this is a judgement call, not a
gate:

- prefer append-only migrations for normal feature work; they are always safe
- a `DROP TABLE`, `DROP COLUMN`, `RENAME COLUMN` or `ALTER COLUMN TYPE` is
  allowed, but **it needs its own PR, merged only after the release that
  stopped using the column has been deployed.** A single PR carrying both the
  code change and the drop cannot work: `cloud-run-prod.yml` runs *Apply
  pending migrations to prod DB* well before *Promote candidate after smoke
  pass*, so the old revision is still serving while the column disappears —
  and Drizzle's `db.select()` expands to an explicit column list, so every
  read of that table errors until the promote lands (indefinitely, if a step
  in between fails).
- so the sequence is: PR 1 stops reading and writing the column (leave it in
  `schema.ts` marked deprecated so no migration is generated) → deploy → PR 2
  drops it → deploy. Reversing that order is a production outage, not a
  style preference.
- the same reasoning is why additive migrations must go the *other* way: a new
  column has to exist before the revision that uses it is promoted, which is
  exactly what the current step order gives you.

### Domain B — Security & Database Logic (Raw SQL owns this)

Supabase-specific features are maintained as hand-authored SQL migration files:
- RLS `ENABLE` / `CREATE POLICY`
- Postgres functions and triggers (e.g., `handle_new_user`)

These files are never generated or touched by `drizzle-kit`. Create them with `supabase migration new <name>`.

One narrow failure-boundary exception is allowed for a newly created
server-only table: append only `ENABLE ROW LEVEL SECURITY` and `REVOKE` to its
generated create-table migration when a later migration failure could otherwise
leave the table client-accessible. Policies, functions, and triggers still live
in a separate Domain B migration. Document the exception in the migration.

## File Locations

| Path | Purpose |
|------|---------|
| `lib/infra/db/schema.ts` | Drizzle schema — Domain A source of truth |
| `lib/infra/db/client.ts` | Drizzle client (`db` export) |
| `drizzle.config.ts` | Drizzle config — `out` points to `supabase/migrations/` |
| `supabase/migrations/` | All migration SQL files (Drizzle-generated + manual) |
| `supabase/migrations/meta/` | Drizzle internal state — do not edit manually |

## Migration Naming Convention

Supabase uses timestamp-based filenames: `YYYYMMDDHHMMSS_description.sql`

- Drizzle-generated files are renamed after generation to match this format
- The `meta/_journal.json` tag and `meta/<timestamp>_snapshot.json` filename must be kept in sync with the renamed SQL file

## Current Migrations

The described ledger is `supabase/migrations/README.md`.

### CI validation

The Validate Migrations job checks the PR diff at checkout. It skips database
setup when the change detector says the database is unaffected. The final
`CI passed` check compares that decision with the Affected jobs result.
Pushes to main always run the full check.

After checking timestamp order against the base branch, CI starts a fresh
local Supabase database while Bun installs dependencies. Both the install and
database startup must succeed before CI lints the schema, checks the rate
limiter functions and runs the database suites through the transaction pooler.
CI replays the migrations and seed on every such run.

The job sets `SUPABASE_USE_SLIM_IMAGES` to keep the download small. Slim images
exist only for the versions a CLI release ships with, so CI runs that release's
Postgres 17 and not production's exact minor version.

**Migration ordering matters**: Drizzle migrations that add columns must be timestamped BEFORE manual migrations that reference those columns (e.g., `search_text` column must exist before the trgm migration creates a GIN index on it).

### Relationship helpers and caller identity

The three relationship predicates above are `STABLE SECURITY DEFINER` SQL
functions with `search_path = public`. They return false unless their first
argument equals `auth.uid()` (including false for a missing session). Every
RLS policy passes `auth.uid()` first; server code uses explicit Drizzle
predicates instead. Policy-shaped calls retain their relationship and time
checks. The migration replaces only function bodies and preserves all existing
EXECUTE grants; do not add permission-denied function paths (see
`docs/RATE_LIMITING.md`, "Do not execute a denied function AS anon"). No tables,
columns, indexes or stored rows are added.

### Invite links

`invite_links` holds both kinds of invitation: a person's friend link
(`group_id` is null) and a group's link. Each owner has at most one of each
per group, and a group has at most one. The ten-character `code` is the
primary key and the secret, so neither client role can read the table and the
account export leaves it out. `expires_at` defaults to seven days after the
insert. Issuing a link returns the live one or replaces the expired one.

The composite foreign key to `chat_group_members` deletes a group's link when
its owner leaves, hands the group over or deletes it. Removing a member
deletes the link in the same transaction, because anyone holding it can join
without approval.

`acceptInvitation` connects two friends or adds a group member. For a group it
locks the pair, then the group, and resolves the code again before inserting,
so a link disabled meanwhile cannot be used. `joined_at` is the time of the
tap, which keeps meals shared earlier hidden. Joining creates no friendship.
An expired code that has not been replaced still answers people who already
joined or connected through it, and nobody else. See
[ADR 0050](adr/0050-one-short-link-for-every-invitation.md).

### Invite consent: removals and released handles

Accepting a friend link, or an older link that carries the inviter's
`public_profiles.handle`, needs no further approval: sharing it is the inviter's consent. Two tables keep that consent honest:

- `friend_removals` — `removeFriend` deletes the edge and inserts (remover →
  removed) in one transaction under the pair lock (`lockPairSql`). Under the
  same lock, `respondToFriendRequest` refuses to send or accept a request
  while either direction has a removal. Only the viewer's own removal is
  included in group details. `acceptInvite` refuses the removed person with the invalid-link
  404, and the invite preview answers it the same way (`getFriendshipStatus`
  returns `'blocked'`). The row is deleted only when the remover accepts the
  removed person's link. Exported under `social.friendRemovals` (the user's own
  removals only).
- `released_handles` — the `public_profiles_reserve_handle` trigger records
  every handle a profile gives up and refuses it to anyone else, raising a
  unique violation on `public_profiles_handle_uniq` so the app answers it like
  a taken handle. `upsertPublicProfile` returns its 409 and
  `getOrCreateMyProfile` retries with another handle. `renameMyProfile` changes
  only the display name, keeping older invite links valid. Each claimed and released
  handle is locked (transaction-scoped advisory lock, sorted) before the check,
  so a claim racing a release waits and then sees the reservation. An upsert
  for an account that already has a profile skips the INSERT-time check and is
  checked by the UPDATE it becomes, after the row lock, so a handle lock is
  never held while waiting for a profile row (no 40P01 against a concurrent
  handle change). The reservation is permanent; the previous owner may reclaim it, which deletes
  the row. It records the account-delete cascade too: referential actions run
  as the table owner, so Supabase Auth's role needs no grant. Exported under
  `social.releasedHandles`.

**Storage (500 MB plan).** One row in each table is about 150 B with its
indexes (a ≤20-char handle or two uuids, a timestamptz, the PK and one
secondary index). `released_handles` only grows, by one row per handle given
up, including after account deletion; `friend_removals` holds one row per
removal not yet cleared. Even 100,000 rows of each is about 30 MB, far below
the plan; today there are a handful of users.

Neither table has client grants; both are read and written only on the owner
connection.

### Under-logged days: confirmed or skipped

A past day under 85% of the calorie target stays out of the averages until the person answers for it. Each answer has its own table, with one row per person and local date:

- `day_completion_marks`: "That's everything I ate". Every reader counts the day at its logged calories.
- `day_skips`: Skip. The day stays out of the averages and is no longer asked about. It still shows as an under day and can be confirmed later. Only the heatmap, the morning reminder and the account export read it.

If a day has both rows, the confirmation wins. Never record a skip in `day_completion_marks` ([ADR 0047](adr/0047-a-skipped-day-has-its-own-table.md)).

### Retiring `friendships.status = 'blocked'` (follow-up, not yet written)

Blocks moved to `user_blocks` in `20260925125100`. Prod migrations apply before the new Cloud Run revision is promoted, so the previous revision keeps serving for a while and still blocks by writing the pair's `friendships` row as `'blocked'`. Two things cover that window:

- `'blocked'` stays in `friendships_status_check`, so the old block endpoint does not fail.
- The `convert_legacy_friendship_block` trigger (`AFTER INSERT OR UPDATE OF status ... WHEN (NEW.status = 'blocked')`) converts each such row as it is written. It inserts `user_blocks(requested_by → other member)` when `requested_by` is one of the pair, deletes the pair's notifications about each other, and deletes the edge. Without it, the pair would not be hidden from each other and could never be unblocked.
- The `drop_friendship_of_blocked_pair` trigger (`AFTER INSERT OR UPDATE OF status ... WHEN (NEW.status <> 'blocked')`) deletes any other edge written for a pair with a `user_blocks` row. The old `acceptInvite` looks only at `friendships` for a block, so without it a blocked person redeeming the blocker's invite link in the window would become their friend again.

Once the new revision is fully promoted and no older revision can serve traffic, ship one follow-up change:

1. A Domain B migration that drops both triggers and their functions (`DROP TRIGGER convert_legacy_friendship_block ON public.friendships; DROP FUNCTION public.convert_legacy_friendship_block();`, and the same for `drop_friendship_of_blocked_pair`), deletes any stray `'blocked'` rows, and a schema change that removes `'blocked'` from `friendships_status_check` (Drizzle, `lib/infra/db/schema.ts`).
2. Code: delete the leftover `<> 'blocked'` / `=== 'blocked'` guards on `friendships.status`: `lib/actions/groups/feed.ts` (the friend-list filter), `lib/actions/groups/friendship.ts` (`acceptInvite`'s edge read, promote and reconcile, and `removeFriend`), and `lib/domain/account-export/social.ts`. `getFriendshipStatus`'s `'blocked'` return comes from `user_blocks` and `friend_removals` and stays.

## Meal Persistence Contract

- Circle auto-sharing requires both `auto_share_to_circle = true` and a recorded
  `auto_share_updated_at`. Older profiles could inherit `true` before consent
  timestamps existed. Settings show auto-sharing as off for those profiles
  until the owner opts in. This applies to future saves and leaves existing
  meal visibility unchanged. The profile read sets `shouldAskAutoShare`
  to true only when the user has no recorded choice and no saved meals
  across all dates. The first save asks even with an empty circle.
  Both choices set the timestamp before the meal is saved, so deleting
  the meal or signing in elsewhere does not bring the dialog back.
- The analysis pipeline keeps bounded nutrition in memory as
  `{ low, mid, high }` while LLM adjustment is still in play.
- Persisted `meals` and `meal_items` rows store **flat numeric nutrient values**.
- For persisted meal history:
  - `calories_kcal`, `protein_g`, `carbohydrate_g`, and `fat_g` store the
    goal-adjusted values shown to the user.
  - All other nutrient columns store the gram-scaled nutrient totals directly.
- Legacy rows that still contain true bounded macro objects cannot be
  reconstructed exactly because meals do not store historical goal/aggression
  snapshots. The flattening migration only preserves macro rows that were
  already effectively flat (`low = mid = high`) and leaves ambiguous legacy
  macro values null instead of inventing new ones from the current profile.
- The same legacy-nulling rule is applied to child `meal_items` macro columns
  whenever the parent meal-level macro is ambiguous, so old persisted cards do
  not show contradictory totals vs item/group subtotals.

## Ingredient Search Architecture

> **Current matcher: in-container GCS card search** (`lib/ai/matching/cards/`, since 2026-10;
> vectors moved to GCS in 2026-12). Every Cloud Run container loads the search artifact
> (`catalog.json`, `index.usearch`, `texts.f16`, `text-rows.json`) pinned by `CARD_INDEX_URI`
> from `gs://kallo-prod-card-search` and runs both meal matching and manual ingredient search
> (`lib/domain/ingredients/search/`) in memory, fetching per-100g nutrition from
> `vietnamese_food_composition` by primary key. Cards are curated in `data/food-cards/cards.jsonl`
> and synced into `food_cards`; `scripts/data/food-cards/search-artifact/build-search-artifact.ts`
> derives every card string from `food_cards` + `vietnamese_food_composition`, loads existing
> embeddings from the GCS embedding store (`f1/by-key/embeddings.json`, seeding from legacy
> `food_card_texts` on the first run), embeds only newly added strings via Vertex
> (`gemini-embedding-001`), verifies index-vs-exact parity, and publishes the artifact.
> `lib/ai/cache/embedding-cache.ts` is an L1 in-memory LRU cache only; Postgres vector and
> trigram indexes were dropped in `20261208040000_drop_unused_search_indexes.sql`, and the
> retired `food_card_texts`, `food_card_text_rows`, `ingredient_query_embeddings`, and
> `vietnamese_food_composition.embedding` structures drop in the follow-up contract PR once this
> release is promoted.

### In-Container Search & Diacritic Routing

Card retrieval (`lib/ai/matching/cards/`) and manual ingredient search (`lib/domain/ingredients/search/`) run in container memory over the GCS card search artifact (HNSW `usearch` vector index + in-memory trigram `LexicalIndex`), plus a lightweight lexical match over uncarded rows (barcode-scanned packaged products in `vietnamese_food_composition` with no `food_cards` entry). Nutrition macros are fetched by primary key from `vietnamese_food_composition`.

#### Diacritic Routing (Critical Design Decision)

Vietnamese diacritics are **semantically load-bearing**: `bò` = beef, `bơ` = butter, `bổ` = nutritious. `LexicalIndex` (`lib/ai/matching/cards/lexical-index.ts`) maintains both a raw NFC trigram side and an ASCII-folded side and routes each query by diacritics:

| Query type | Detection | Index side searched | Example |
|---|---|---|---|
| Has diacritics | `fold(query) !== normalized` | Raw NFC trigram index | "Nước mắm" → exact match |
| No diacritics | `fold(query) === normalized` | ASCII-folded trigram index | "nuoc mam" → finds "Nước mắm" |

**Never normalize both sides** — this causes semantic collisions (bò/bơ/bổ would all collapse to "bo").

#### Embeddings

- **Model**: `gemini-embedding-001` (768 dimensions, stored as little-endian float16 in GCS)
- **Builder**: `scripts/data/food-cards/search-artifact/build-search-artifact.ts` (reuses cached vectors from `f1/by-key/embeddings.json` and embeds only newly added card strings via Vertex)

#### Query Embedding Cache (L1 Memory + Live Embed)

The query-side embedding (for an ingredient name or manual search query) is resolved through an in-process LRU cache in `lib/ai/cache/embedding-cache.ts` (capped at 5,000 entries):

| Tier | Source | Latency | Location |
|------|--------|---------|----------|
| L1 | In-memory LRU `Map<string, number[]>` (5,000 cap) | ~0ms | `lib/ai/cache/embedding-cache.ts` |
| Live | Vertex / Gemini API (`gemini-embedding-001`) | ~150-400ms | External API (hidden behind Call 1 prewarm) |

**Input normalization**: All inputs are normalized via `normalizeIngredientKey()` (NFC + lowercase + trim) at the entry point of both `resolveQueryEmbedding()` and `cacheQueryEmbedding()`.

- **L1 hit**: Returns immediately from process memory and refreshes LRU recency. Lost on server restart.
- **L1 miss**: Calls Vertex/Gemini API (subject to consent in manual search), then stores the vector in L1. The legacy Postgres L2 table (`ingredient_query_embeddings`) and `synonym_candidates` logging were retired from the live path.
- **Provider memo (in front of live embed)**: `lib/ai/cache/provider-embedding-memo.ts` is a second in-memory map at the SDK call boundary, keyed on the **raw** text (no `normalizeIngredientKey`), catching the speculative-prewarm race and serving when `PIPELINE_EMBEDDING_CACHE_ENABLED=false`.

### Pipeline Flow (App-Level)

```
User describes meal → LLM decomposes into ingredients (Call 1, speculative prewarm embeds in parallel)
  → For each ingredient:
    1. Normalize name: NFC + lowercase + trim
    2. Resolve query embedding (L1 LRU → Vertex/Gemini API)
    3. Search in-container GCS card index (usearch HNSW + in-memory lexical index; degrades to lexical-only if unavailable)
    4. Fetch per-100g nutrition rows from vietnamese_food_composition by PK
    5. Call 2 estimates portions & macros from grounded candidates
```

## DB Client Usage

```ts
import { db } from '@/lib/infra/db/client';
import { userProfiles } from '@/lib/infra/db/schema';

const profile = await db.query.userProfiles.findFirst({
  where: (t, { eq }) => eq(t.userId, userId),
});
```

The `db` instance uses `postgres-js` under the hood with `DATABASE_URL` from env.

## CLI Commands

### Local (Drizzle)

| Command | Description |
|---------|-------------|
| `bun db:generate` | Generate migration from schema changes |
| `bun db:migrate` | Apply migrations locally via Drizzle |
| `bun db:studio` | Open Drizzle Studio (DB browser) |

### Remote (Supabase)

| Command | Description |
|---------|-------------|
| `bun dbr:reset` | Reset linked remote DB, re-run migrations + seed + backfill embeddings |
| `bun dbr:reset:nobackfill` | Reset linked remote DB without embedding backfill |
| `bun dbr:push` | Push local migrations to remote |
| `bun dbr:pull` | Pull remote schema changes into local migrations |
| `bun dbr:diff` | Diff local schema against remote |
| `bun dbr:status` | List migration status on remote |

### Testing

| Command | Description |
|---------|-------------|
| `bun run test` | Run all unit tests |
| `bun run test:watch` | Run tests in watch mode |
| `bun --env-file=.env.local run test -- lib/infra/db/__tests__/` | Run DB-level search tests (requires remote DB) |

### Scripts

| Command | Description |
|---------|-------------|
| `bun card-index:local` | Build a local card search artifact dry-run with local embedding cache |
| `bun --env-file=.env.local scripts/data/food-cards/sync-cards.ts` | Sync `data/food-cards/cards.jsonl` into `food_cards` |

### Query health

`scripts/bench/query-health.sql` shows which tables are read row by row and which statements read the most for the rows they return or change, from Postgres's own counters. It only reads. Run it with `psql` against the target project.

| Part | What it lists | What to look for |
|------|---------------|------------------|
| 1 | When the counters were last reset | Totals cover everything since then, so a query that was fixed or retired can still rank. An empty date means never. |
| 2 | The 20 tables that sequential scans (reads that use no index) read the most rows from | `rows_per_seq_scan` close to `live_rows` on a large table: some query reads the whole table. Check its plan with `EXPLAIN`. The read may be meant, or an index may be missing. |
| 3 | The 20 statements that read the most 8 kB blocks | Many `blocks_per_call` for few `rows_per_call`, which counts rows returned or, for a write, rows changed. `role` tells the app's queries (`postgres`) from Supabase's own, such as `pgbouncer`. |

Queries show `$1` where their values were. Migrations, `VACUUM` and other commands appear as they were written, and a one-off among them can take a row in part 3. `pg_stat_statements` lives in the `extensions` schema, so the script names it in full.

## Seeding Reference Data

`bun dbr:reset` runs `supabase db reset --linked` (applying all migrations and `supabase/seed.sql`, which inserts the 526 VTN FCT 2007 records into `vietnamese_food_composition`) and then runs `scripts/data/food-cards/sync-cards.ts` to sync `food_cards`.

Data-curation migrations that change food names or cards are picked up automatically by the production deploy's card search artifact builder (`scripts/data/food-cards/search-artifact/build-search-artifact.ts`), which embeds only newly added card strings via Vertex into the GCS embedding store — there is no longer a Postgres `embedding = NULL` backfill step. Because Supabase applies migrations before `seed.sql`, curation migrations for separately imported USDA rows must still tolerate those rows being absent in a fresh FAO-only reset.

## Known Quirks & Gotchas

### Supabase Remote DB

- **`dbr:push` search_path**: The CLI login role doesn't have `extensions` schema on search_path. Migrations using pgvector/pg_trgm must include `SET search_path TO public, extensions;` at the top.
- **No `ai` schema**: This project does NOT have the Supabase AI schema — no in-database embedding generation. Use the external backfill script instead.
- **`dbr:push` doesn't run seed.sql** — only `dbr:reset` does.
- **`dbr:reset` (and `dbr:reset:nobackfill`)** requires interactive `y` confirmation.
- **Failed migration repair**: `supabase migration repair --status reverted <timestamp> --linked`

### Drizzle + Supabase Coexistence

- Drizzle migrations must be timestamped **before** manual migrations that reference their columns.
- When reordering, update `meta/_journal.json` entries AND rename `meta/<timestamp>_snapshot.json` files.
- `migrations.prefix: 'supabase'` in `drizzle.config.ts` enables timestamp-based naming.

### PostgreSQL

- **Generated columns** cannot use `array_to_string()` (not IMMUTABLE in Supabase) — use triggers instead.
- **TRUNCATE** on tables with FK references needs `CASCADE` — the seed file avoids TRUNCATE entirely.
- `unaccent()` requires the `unaccent` extension to be created first.

### Bun

- `bun` does NOT auto-load `.env.local` for scripts — use `--env-file=.env.local` flag.
- `DATABASE_URL` password may contain `?` or `#` — use `encodeDbUrl()` from `@/lib/infra/db/client` to safely encode.

### Embeddings (Gemini)

- **Model**: `gemini-embedding-001` — sunset Jul 14, 2026. `text-embedding-004` is deprecated.
- **Free tier**: 100 requests/minute, 1000 requests/day **per project** (not per key).
- Each text in a batch counts as a separate request.
- The backfill script uses 35s delay between batches of 50 to stay under limits.

## Voice samples for accuracy review

`voice_review_samples` has one row per user profile, with RLS enabled, no
anonymous or authenticated privileges and no client policy. The server inserts
a reservation only on an adult's explicit opt-in while holding the profile row
lock and checking AI consent. The access check supplies the profile's
`voice_review_epoch`. Deletion and consent or age changes that disallow sharing
rotate it under the same lock. Older uploads cannot reserve a new row. A
result fills only the matching, unexpired reservation. Deleting the sample, withdrawing AI consent, losing age eligibility
or deleting the profile prevents a pending transcription from recreating it.
The account export excludes pending and expired rows.

**Storage on the 500 MB plan.** The pool holds at most 40 reservations or
samples. At 853,392 bytes per Base64 WAV and at most 8,000 bytes of text,
40 full rows contain up to 34.5 MB of payload, plus indexes, TOAST and row
overhead. A transaction advisory lock serializes the capacity check and insert.
A full pool still permits replacing one's own sample. Other users receive
their text and an explanation that the sample could not be saved.

Samples expire after 167 hours. `reap-voice-review-samples-hourly` runs at
minute 14 to remove expired rows and unfinished reservations older than five
minutes. Alert on failed jobs or rows older than seven days. Run
`public.reap_voice_review_samples()` as the service role for a missed sweep.
Review [the voice data flow](VOICE.md) before changing the jobs or access path.

## Nutrition-label scans (private bucket)

Every label photo the scanner sends to the vision model is kept, with what the
model made of it — the future OCR eval set. Code: `lib/domain/nutrition/label-images/`.

- **What is stored.** The photo in the PRIVATE `nutrition-labels` R2 bucket
  (`docs/STORAGE.md`) at
  `{user_id}/{id}.{ext}` — re-encoded server-side in its own format with the
  EXIF orientation applied and ALL metadata (EXIF incl. GPS, XMP, IPTC)
  dropped; the row's `mime_type`/`byte_size` describe that stored copy. The
  original bytes are never stored: if re-encoding fails, nothing is kept. Plus
  a `nutrition_label_images` row: `status`
  (`succeeded` / `failed`), `result` (the parsed label exactly as returned to the
  client) or `error_code` (`no_label_detected`, `rate_limited`, `timeout`,
  `invalid_model_output`, `server_error`, …), `model`, `latency_ms`, and — once
  the scan is logged through `POST /api/v1/nutrition-label/log` — `meal_id` plus
  `reviewed_result` (the user's correction: product name, amount, unit and
  nutrients — not the diary day, timezone or model confidence). Model output
  vs user correction is the eval signal. A scan is linked once: the update is
  guarded on `meal_id IS NULL`, so a replayed `/log` cannot re-point it.
- **When.** Only after every gate (auth, premium, body cap, image validation,
  the OCR spend guard): the re-encode + upload starts alongside the model
  call. When the model answers and the upload has already finished (the usual
  case), the row is inserted before replying — a few ms, the only latency
  keeping a scan adds — and the mobile reply carries `labelImageId` only if
  that insert succeeded. If the upload is still running, the reply has no id
  and the row is written after the response via `after()` (best-effort on
  Cloud Run — see `docs/GOOGLE_CLOUD_RUN.md` §8). A failed scan's row is
  always written via `after()`. Neither write can change the scan reply or its
  status. A failed row insert removes the uploaded photo, so photo and row do
  not diverge (this also catches an upload that lands after account deletion
  purged the prefix: its insert fails on the user FK). A request refused
  before the model call stores nothing. Only the mobile log route links a scan
  to its meal today; the web action keeps the photo and outcome but returns no
  id.
- **Readers.** The owner: a 10-minute signed URL from
  `GET /api/v1/nutrition-label/images/{imageId}` (ownership checked on the row;
  anyone else gets 404). The team: service role only, e.g. from the Supabase
  dashboard or a script using `SUPABASE_SERVICE_ROLE_KEY`; there is no admin UI.
  No other user can read a photo or a row. Writes are server-only (service
  role) — the bucket has no client insert/update/delete policies.
- **Retention.** Until the account is deleted. `deleteAccountAction` purges the
  `{user_id}/` prefix (fail-closed, before the auth user is deleted) and the auth
  cascade removes the rows. There is no time-based purge. "Export my data"
  lists each scan under `labelScans` and its photo under `files`.

## pipeline_requests retention (Decision A)

`pipeline_requests` stores raw meal input + `userContextJson` for short-window
operational debugging only. Access is service-role-only (RLS with no policies).
Retention is 7 days enforced by `public.reap_pipeline_requests()`, scheduled
daily via `pg_cron` when the extension is granted; otherwise the function must
be invoked from a daily worker.

`pipeline_runs` (this spec, §0.4) is the analytics source — it stores
`user_id_hash` only, never raw input.

### Telemetry retention and request summaries

`20261015183833_trace_summaries_and_retention_indexes.sql` expands
`pipeline_requests` with nullable meal name (writer caps it at 160 characters),
profile, attempted models, displayed kcal/macros, item count, error code and
`trace_logged`. The final status/duration update writes these once, best-effort
on the production path. Older rows remain NULL. `trace_logged` means the local
stdout capture completed without a known drop/truncation; it is not a Cloud
Logging delivery acknowledgement. The `(created_at DESC, id DESC)` index
supports keyset readers. Kallo admin reads the table directly;
`public.analytics_requests_page` also exposes a `summaries` object keyed by
request UUID, preserving its existing positional `rows` contract.
Account export includes meal name, displayed kcal/macros and item count; model
configuration, attempted model versions, internal error code and capture status
remain documented operational exclusions.

`pipeline_llm_calls.prompt_rendered` and `pipeline_stage_logs` are no longer written by the app
(`lib/ai/pipeline/telemetry/trace.ts`): full stage and LLM traces emit only to `cloudTrace`
(Cloudflare D1 via `kallo-trace-ingest`), while `recordPromptVersion` continues registering
`prompt_versions` rows so D1 traces keep their `promptVersionId`. The legacy tables stay in
place until `admin.kallo.fit` removes its Postgres fallback queries and the contract migration
drops them.

`20261015183834_trace_retention_and_request_summaries.sql` installs these daily
service-role-only reapers (UTC schedules, following the existing pg_cron jobs);
`20261016034535_shorter_telemetry_retention.sql` shortened five of them to 61 days
(the admin dashboard's longest window is 30 days, plus the prior 30 days its change
badges compare against, plus 1; the spend cap reads only today's budget rows):

| Table | Days | Function | UTC |
| --- | ---: | --- | --- |
| `analysis_model_budget_events` | 61 | `reap_analysis_model_budget_events()` | 04:01 |
| `pipeline_runs` | 61 | `reap_pipeline_runs()` | 04:04 |
| `unmatched_ingredients` | 61 | `reap_unmatched_ingredients()` | 04:10 |
| `synonym_candidates` | 61 | `reap_synonym_candidates()` | 04:13 |
| `pipeline_request_replay_audit_logs` | 61 | `reap_pipeline_request_replay_audit_logs()` | 04:16 |

Each invocation deletes strictly older rows in up to twenty 5,000-row batches,
using a created_at-leading index and skipping locked rows. It returns the
deleted count. Batches share one transaction; a large initial backlog may need
repeated manual calls. Scheduling fails loudly if pg_cron/grants are absent;
the migration must not silently claim an active policy. Budget rows retain
individual attempt granularity. Reviewed synonym suggestions also expire;
promote useful knowledge to curated data before 61 days. The duplicate
`pipeline_requests_user_id_created_at_idx` is removed, retaining the
schema-owned `pipeline_requests_user_created_idx`.

## Rate limiter tables

Full design and ops runbook: `docs/RATE_LIMITING.md`. What matters at the
database level:

- **`rate_limit_counters`** — one row per `(key_kind, key_hash, route)` holding
  all three windows (`minute_start`/`minute_count`, `hour_*`, `day_*`). Composite
  primary key `rate_limit_counters_pkey`, which `rate_limit_consume()` targets by
  name via `ON CONFLICT ON CONSTRAINT`. **No secondary index by design**: the
  only reader is the primary key, so an `updated_at` index would be written on
  every guarded request purely to serve one nightly reaper.
- **`UNLOGGED` + `fillfactor = 70`** (`20260901194713`). The table is soft
  state: no WAL, so it is truncated on crash recovery, not replicated, and
  absent from PITR. Acceptable — losing it costs one window of quota, and it is
  written on every guarded request including unauthenticated traffic. The low
  fillfactor keeps the consume upsert's updates HOT (there is no secondary
  index, so HOT applies to essentially every update).
- **`rate_limit_events`** — the audit trail, ordinary LOGGED storage, indexed on
  `(route, created_at)`. Hashed keys only. Rows are **aggregates**: the writer
  coalesces identical `(route, key_kind, key_hash, reason, source)` tuples in
  memory and flushes batched inserts, so a row carries `hits` plus
  `created_at` (first seen) and `last_seen_at`. Read volumes with `sum(hits)`,
  never `count(*)` — one write per blocked request would have turned a flood
  into database write amplification on the same 2-connection pool the limiter
  protects.
- Both tables are server-only: RLS enabled with **no policies**, `REVOKE ALL`
  from `anon`/`authenticated`, DML granted to `service_role`. That block is
  appended to the Drizzle-generated create-table migration under the documented
  failure-boundary exception, so the tables can never exist client-accessible.

**`public.rate_limit_consume(...)`** is a `SECURITY DEFINER` plpgsql function
with `SET search_path = pg_catalog, pg_temp`, EXECUTE revoked from
PUBLIC/anon/authenticated and granted to `service_role`. It performs one
`INSERT … ON CONFLICT DO UPDATE … WHERE <headroom>`: Postgres takes the row lock
before evaluating the `WHERE`, so concurrent callers serialize and a blocked
request writes nothing. Windows use the **three-argument**
`date_trunc(field, source, 'UTC')` — the two-argument form would truncate in the
session `TimeZone`, which under a transaction pooler is not a session we own.

**Reapers** (`20260901194715`, all on the fail-loud pg_cron schedule):
`reap_rate_limit_counters()` (2 days, deleted in 50k `ctid` batches),
`reap_rate_limit_events()` (30 days). The legacy analysis guard's tables
(`analysis_rate_limit_windows`, `analysis_in_flight_limits`,
`analysis_guard_events`), their reapers and the 7-argument consume were dropped
by `20261025185300` + `20261025185310` once the guard had been merged into the
limiter and deployed.

**Slots and the AI spend brake** (`20261025133838` + `20261025133900`, slots
reworked by `20261027110720` → `20261027110730` → `20261027110836`).
`rate_limit_counters.slot_expiries` holds one expiry per request holding a
one-at-a-time slot; an entry past its time reads as free. (The first version
kept one `slot_count` with one shared `slot_expires_at` that every new holder
pushed forward, so a slot whose release never arrived never expired while its
owner kept trying — the Oct 2026 relog lockout.) **`ai_spend_days`** holds
one row per UTC day with the app-wide AI spend in micro-USD
(`spent_micro_usd`, `first_blocked_at`). `ai_spend_days` is LOGGED on purpose —
it is money, and a crash must not hand out a fresh budget — and is never
reaped (one row a day). Same server-only boundary as the other limiter tables.
An 11-argument `rate_limit_consume(...)` overload checks the brake (locking the
day row `FOR UPDATE`), then the key's windows and slot in the same upsert, and
books the reservation only once both admitted; `rate_limit_release(...)` frees
a slot and settles spend by a signed delta. A slot is freed only by its own
holder before it expires (the release passes back the `slot_expires_at` the
consume returned and removes that one entry), so a request that outlived its
slot cannot free a later holder's. Both functions take the day's spend row before the key's counter
row; the opposite order in either one deadlocks against the other. The
11-argument consume is the only one: the generic limiter calls it with no slot
and no spend.

### Local pooler

`supabase/config.toml` enables `[db.pooler]` in transaction mode on port 54329,
so local and CI connect the way production does. The username is
**tenant-qualified**: `postgresql://postgres.pooler-dev:postgres@127.0.0.1:54329/postgres`.
A plain `postgres` user is rejected with `Tenant or user not found` —
`pooler-dev` is the CLI's fixed local Supavisor tenant id, not `project_id`.
CI's `migrations` job runs `rate-limit-consume.db.test.ts` through that port.
