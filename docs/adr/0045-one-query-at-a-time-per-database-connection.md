# 0045. Send one query at a time on each database connection

Status: Accepted (2026-12-25)
Code: `lib/infra/db/client.ts` (`getClient`), `patches/postgres@3.4.9.patch`, `lib/infra/db/__tests__/connection/pooler-burst.db.test.ts`

## Context

When every connection in the pool is busy, postgres.js can send a second query on a connection that is still waiting for its first answer. This is called pipelining. It happens behind a query with no parameters, such as the two that `/api/healthz` runs.

Production connects through Supabase's pooler in transaction mode. The pooler lends a database backend to a connection until the first answer is complete, then gives it to someone else. A query pipelined behind the first can lose its answer. The connection then waits for good, because postgres.js 3.x has no query timeout to free it.

In December 2026 the phone app's dashboard request hung for the full 60 s at least four times, each time while a health check was running. On the dev database, traffic that arrived during a health check hung in the same way, depending on timing. Bursts sent through one pool of 8 left all 8 connections stuck within 10 bursts.

postgres.js 3.x has a `max_pipeline` option, but any value that turns pipelining off also breaks `sql.begin`: the driver skips the callback that reserves the connection, so every transaction fails with `UNSAFE_TRANSACTION`. 3.4.11 has the same bug.

## Decision

- The app's client sets `max_pipeline: 0`.
- `patches/postgres@3.4.9.patch` makes the driver always run the transaction callback, and adds the option to its types. `bun install` applies it.

## Consequences

- When all connections are busy, the next query waits for a free one. Most queries already did, because the driver never pipelines behind one that has parameters. Response times did not change in a benchmark of 1 to 100 queries at once.
- Removing `max_pipeline: 0` brings the hang back. Raising `DB_POOL_MAX` does not prevent it: a pool of 20 lost connections the same way.
- Removing the patch but keeping the option breaks every transaction. The patch applies to 3.4.9 only, so a version bump drops it, and the type check then fails on `max_pipeline`.
- `Dockerfile` copies `patches/` before `bun install`. Without that, the production image would not build.

This record is retired when the app moves to postgres.js 4, where `max_pipeline: 1` does the same without a patch. `lib/infra/db/in-flight-queries.ts` also relies on driver internals, so check it in that upgrade.
