# 0036. Food-card seed migrations carry no embeddings and no comments

Status: Accepted (2026-12-02)
Code: `scripts/data/food-cards/card-sql.ts` (`buildCardSql`), `scripts/data/food-cards/build-seed-migration.ts`, `scripts/data/food-cards/sync-cards.ts`

## Context

`buildCardSql` turns `data/food-cards/cards.jsonl` into one SQL script. `build-seed-migration.ts` writes it as a migration under `supabase/migrations/`, and `sync-cards.ts` applies the same script straight to a database. The cards were curated with Opus (a rewrite plus an independent audit), and the nutrient values on the rows they point at are never edited by that process.

The script used to open with comments naming its source file, card count and sha256, and to label each step. A migration is a new source file, and new files hold no comments ([ADR 0001](0001-no-code-comments.md)), so a seed migration carrying those lines would fail `bun check:comments`.

## Decision

The generated SQL carries no comments. `build-seed-migration.ts` prints the source, card count and sha256 when it writes the file; put that line in the commit message of the migration's PR.

The script does not compute embeddings. It writes each new card string into `food_card_texts` with a NULL `embedding`, and `scripts/db/backfill_card_embeddings.ts` fills them. The prod deploy runs that backfill as a step of `.github/workflows/cloud-run-prod.yml` (also `docs/DATA.md`).

The `card_strings` working table is a session temp table that the script drops itself at the end. It is not `ON COMMIT DROP`: wherever the script runs outside a transaction, that would drop the table right after the statement that creates it, before the steps that read it.

## Consequences

Switching the table to `ON COMMIT DROP` breaks every run outside a transaction, and the later steps fail on a missing `card_strings`. Computing embeddings in the migration would tie a schema migration to a paid embedding API and make it slow. A comment added back to the template fails the comment check on the next seed migration.
