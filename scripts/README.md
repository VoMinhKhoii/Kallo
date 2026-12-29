# Scripts

One concern per folder. Nothing lives at this top level except this file.

| Folder | Concern |
| --- | --- |
| `_lib/` | shared helpers for the scripts themselves (`runtime.ts`) |
| `assets/` | brand/PWA asset generation (splash mark, icons, and the Koboyo surface-state illustration cast via `gen-illustrations.mjs`) |
| `bench/` | cost, KPI and baseline SQL rollups |
| `ci/` | gates run by GitHub Actions (affected jobs, migrations, structure, security report) |
| `cloud-run/` | Cloud Run deploy plumbing, smoke checks, deploy lease |
| `data/` | one-off data pipelines: `usda/`, `vtn_fct/`, `translate-usda-vietnamese/` |
| `db/` | database backfills and coverage probes run against a live DB |
| `dev/` | local developer conveniences (worktree env links, live OCR probe, `push-gates/`: the fast CI gates `.githooks/pre-push` runs before an agent's push, `evidence/`: real browser and simulator screenshots for a PR, `docs/REAL_RUN_EVIDENCE.md`) |
| `enrich/` | NIN food enrichment ingestion |
| `ops/` | scheduled/manual production operations (deletions, webhook upkeep) |
| `seo/` | search-engine notifications — `indexnow.ts` pushes public pages to Bing & co. after they change |

Tests sit in a `__tests__/` folder next to the code they cover.

The AI evals are in "AI evals" on the team's Google Drive, because this repo is
public. Its README says how to run them.

## Trace a meal locally

Use synthetic examples only. Each meal makes paid calls through the same
precise analysis as the food-page capture. It runs outside the HTTP route and
its spend limit. Set up the development database, provider and local card index
as for that capture. Keep input and traces under the ignored `.cache/` directory.

Save an array such as `[{"id":"rice","text":"one bowl of rice","locale":"en"}]`
in `.cache/meals.json`. Use `en` or `vi` and distinct IDs of up to 80 ASCII
letters, digits, underscores or hyphens, starting with a letter or digit.

```sh
CARD_INDEX_URI="file://$PWD/.cache/card-index" bun --env-file=.env.local --conditions=react-server scripts/dev/trace-meal.ts .cache/meals.json .cache/traces
```

Each JSON file records the meal, default US or Vietnamese profile, response,
hold and diagnostics. In `summary.md`, compare the final grams and calories
with the candidate rows. The grounded reader also reports the portion source
and gross grams before inedible parts are removed and the hold is applied.
The single-call reader leaves the portion source as `not reported`.
A question mark means missing nutrition. Failed and unresolved meals still get
traces and cause a nonzero exit. Use a new directory to keep an earlier run.

## KPI rollups

`bench/eval-kpis.sql` contains manually-run KPI rollups over `pipeline_runs`
for the AI pipeline evaluation flywheel. Each block is independently
re-runnable, uses 7-day rolling windows by default, and is intended to be
pasted into psql, Drizzle Studio, or the Supabase SQL Editor for
visible-when-reviewed analysis. `bench/baseline-queries.sql` holds the
before/after baseline queries those rollups are compared against.
