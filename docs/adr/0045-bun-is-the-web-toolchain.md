# 0045. Bun formats, lints, type checks and tests the web code

Status: Accepted (2026-12-24)
Code: `bunfig.toml`, `types/vitest.d.ts`, `.github/workflows/ci.yml`, `scripts/dev/push-gates/plan.mjs`

## Context

Bun 1.5 ships a formatter, a linter, a type checker and a test runner that runs Vitest files. The owner ruled on 2026-12-24 to replace Biome, `tsc` and Vitest with them.

## Decision

`bun fmt`, `bun lint`, `bun check` and `bun run test` replace the old tools, all set up in `bunfig.toml`. The lint rules there are Biome's recommended set under their ESLint names, on top of the rules Bun turns on by default. That set includes the rules Biome adds for React, Next.js and test packages, which `biome rage` does not list; `biome explain <rule>` shows them.

- Production still runs on Node, and `next build` still type checks with `typescript`, so that package stays.
- Tests still import from `vitest`. Bun provides that module, and `types/vitest.d.ts` loads its types.
- A test that needs a DOM starts with `// @vitest-environment jsdom`, `.tsx` files included.
- `bun run test` uses four workers and a 15 second limit per test. Bun's default of eight ran an 8 GB Mac out of memory, and DOM tests timed out.
- Tailwind class sorting is off. Biome only hinted at it, and Bun's order differs in about 300 files.
- The Bun version is not pinned (owner, 2026-12-24).

## Consequences

Tests run on a different runtime from production. The first difference found was `Response.json()`, whose `content-type` carries a charset under Bun and not under Node.

A new Bun release can change a rule or the formatting and fail CI on files nobody touched. The fix is `bun-version` on each `setup-bun` step.

Biome also linted CSS and HTML (`public/offline.html` is the page that ships), and failed `toLowerCase() === 'ABC'`, an assignment inside an expression, an untyped `let`, `Promise()` without `new` and an explicit `return undefined` from a `void` function. Bun has no rule for these, or only one that also rejects `Array(3)`. Bun does not lint JSON either: `scripts/ci/__tests__/json-keys.test.ts` replaces the duplicate key check.

`bun test` never looks inside a folder whose name starts with a dot. The structure gate refuses a test there.
