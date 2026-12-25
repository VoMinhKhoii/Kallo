# 0001. Code carries no comments

Status: Accepted (2026-12-02)
Code: `scripts/ci/check-comments/` (`check-comments.mjs`), `comment-baseline.json`, `.claude/skills/delete-comment/SKILL.md`

## Context

On 2026-12-02 the repo held 68,624 comment lines across 3,463 source files: 39,299 in TypeScript and JavaScript, 25,428 in Dart, 2,866 in SQL, 785 in Swift and Kotlin and 246 in CSS. Most of them were written by agents. Read one by one, they fall into four kinds:

- Tautologies repeat what the code, its names or its types already say.
- Stale comments describe code that has since changed, or narrate how a PR got there.
- Excuses make a shortcut look acceptable ("for now", "workaround", "kept in sync by hand"). The next agent reads the excuse as permission and copies the shortcut.
- Decision records explain something non-obvious that a careful editor would otherwise undo.

Only the last kind is worth keeping, and a comment is a poor place for it: nobody reviews it when the code under it changes, and it cannot be found from outside the file.

## Decision

Source files carry no comments. A decision record moves to `docs/adr/`. An excuse becomes a GitHub issue for the shortcut. Tautologies and stale comments are deleted.

`node scripts/ci/check-comments/check-comments.mjs` (`bun check:comments`) enforces it in CI's lint job and in the pre-push gate. It lexes TypeScript, JavaScript, JSX, Dart, Swift, Kotlin, SQL and CSS, so a `//` inside a string, a template, a regex or JSX text is not counted. Its TypeScript lexer matched the TypeScript 6 compiler on every comment in all 2,522 TS and JS files, and its Dart lexer matched the Dart analyzer on all 1,195 Dart files. When a lexer loses its place anyway (a string or regex running past the end of its line, a comment, string or block never closed), the check reports the file as unreadable and fails, instead of counting a wrong number: the fix is a lexer case in `scripts/ci/check-comments/lex/__tests__/`.

The legacy comments are ratcheted. `comment-baseline.json` freezes how many comment lines each file held when the check landed. A file may hold fewer, never more, and a file missing from the baseline may hold none. `--write-baseline` only lowers entries; the first baseline was written with `--write-baseline --accept .`. A file that only moved is re-frozen with `--write-baseline --accept <new path>`, and that line shows up in the PR diff.

Tool directives are not comments for this purpose and stay allowed: `eslint-disable` (which `bun lint` reads) with its reason, `@ts-expect-error`, `@vitest-environment`, `/// <reference>`, bundler hints such as `turbopackIgnore`, Dart's `// ignore:`, `// ignore_for_file:` and `// coverage:ignore-*`, and the `--> statement-breakpoint` markers drizzle-kit writes into migrations.

Exempt paths, listed with their reasons in `scripts/ci/check-comments/config.mjs`: `components/ui/` (shadcn output), `lib/brand/illustrations/` (generated), `.agents/` and `.claude/` (agent tooling). Applied migrations in `supabase/migrations/` stay frozen at their count, since that folder is an append-only ledger; new migrations hold no comments.

`/delete-comment <folder>` (`.claude/skills/delete-comment/SKILL.md`) clears one slice of the backlog at a time.

## Consequences

A reason that used to sit beside the code now sits in an ADR or an issue, one hop away. In return, reasons are reviewable and searchable, and shortcuts are tracked instead of excused.

Agents can no longer explain themselves inline, so a name, a type or a test has to carry the meaning. A rule that once demanded an explanatory comment (`instant = false` in AGENTS.md, a hand-rolled Flutter widget in `apps/mobile-flutter/AGENTS.md`) now demands an ADR.

Moving or splitting a commented legacy file needs the `--accept` step until its comments are gone.

Measured before any deletion, removing every comment takes 67,784 of the 523,426 lines in the checked source files, about 13%. The other 840 comment lines share their line with code, so the line stays. Leaving the frozen migrations aside, it is 65,140 lines. `bun check:comments --stats` prints the current figures in its "removable" column. The first slice, `hooks/` (128 files), removed 1,819 lines where 1,806 were predicted, so the formatters collapse almost no extra blank lines once the comments go.
