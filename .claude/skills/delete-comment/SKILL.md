---
name: delete-comment
description: |
  Clear the code-comment backlog one slice at a time. Lists every comment in a folder,
  sorts each one into tautology, stale, excuse or decision record, then deletes
  tautologies and stale comments, files a GitHub issue for each excuse's shortcut,
  moves decision records into docs/adr/, and tightens the comment ratchet
  (comment-baseline.json). Use when the user types /delete-comment <path>, asks to
  "delete comments", "purge comments" or "run the comment audit" on a folder, or when
  `bun check:comments` blocks a change.
---

# Delete comments

Code comments are banned here ([ADR 0001](../../../docs/adr/0001-no-code-comments.md)). `bun check:comments` fails any file holding more comment lines than `comment-baseline.json` allows, and a file missing from the baseline is allowed none. Each run of this skill clears one slice of the legacy comments and lowers the baseline.

## 0. Pick the slice

`/delete-comment <path>...` takes folders or files. With no argument, take the next area from `bun check:comments --stats`, sized to about 150 files or 1,000 comment lines. Bigger slices make the ADRs shallow and the diff unreadable.

Leave these alone:

- `supabase/migrations/`. Applied migrations are an append-only ledger, so their comments stay frozen.
- Exempt paths listed in `scripts/ci/check-comments/config.mjs`.
- Directives: `biome-ignore` and its reason, `@ts-expect-error`, `@vitest-environment`, `/// <reference>`, `turbopackIgnore`, Dart `// ignore:` and `// ignore_for_file:`, drizzle-kit's `--> statement-breakpoint`. The check never counts them.

`bun check:comments --list <path>` prints every counted comment in the slice with its file and line.

## 1. Classify every comment

Read the code around a comment before you judge it. Each comment gets exactly one category:

| Category | What it is | Action |
|---|---|---|
| Tautology | Says what the code, the names or the types already say. | Delete. |
| Stale | No longer true, or narrates history. | Delete. |
| Excuse | Makes a shortcut look acceptable. | Delete, file an issue for the shortcut. |
| Decision record | A still-true reason that is not visible in the code, which a careful editor would otherwise undo. | Move into an ADR, then delete. |

How to tell them apart, with examples from this repo:

- **Tautology.** `/* Empty state */` above the empty state. `/** The Supabase user id. */` on `userId`. Section labels like `/* Right: P/C/F macros + calories */`. A JSDoc that rephrases the signature.
- **Stale.** Before calling a comment stale, grep for the symbol, file or behavior it names and confirm it is gone or different. Process narration is always stale, because git history keeps it: "Local Codex review: …", "round 3 fix", "was X before #512".
- **Excuse.** "for now", "temporary", "workaround", "hack", "TODO", "until X ships", "kept in sync with Y by hand", "the seam is unwired, do not delete it", a magic number with a shrug attached. The comment exists so the shortcut survives review. Name the shortcut itself, not the comment.
- **Decision record.** An outside constraint (a platform or library bug, an API contract, a product ruling, a measured number) or a "do not change X, because Y". Example: "`byUserDate` is a 3-element PREFIX of the key the query is registered under; prefix matching is what reaches it. Do not add `exact: true`."

When a comment could be a tautology or a decision record, ask whether an editor who reads only the code would break something once the sentence is gone. Yes makes it a decision record. No makes it a tautology.

A comment in a test usually says why the case exists. That is a decision record about the behavior under test, so it joins the ADR for the module the test covers.

Keep a ledger as you go, one line per comment: `path:line<TAB>category<TAB>target`, where the target is the ADR file, the issue draft, or `-`. The PR description reports its totals.

## 2. Decision records go to ADRs

- File: `docs/adr/NNNN-the-decision-in-kebab-case.md`, next free number (`ls docs/adr`), template in `docs/adr/README.md`.
- One ADR per decision, or per tight set of decisions one module makes for the same reason. Grep `docs/adr/` for the module first and extend an existing ADR rather than writing a near-duplicate.
- When `docs/`, AGENTS.md or an existing ADR already records the decision in full, write nothing new: the ledger's target is that document.
- Point at code by path and symbol, never by line number.
- Write for a reader who never saw the comment: the context, the decision, and what breaks if someone undoes it. Keep every number, identifier, quoted string and product ruling exactly as the comment had it.
- Run the prose through the humanizer skill (`~/.claude/skills/humanizer/SKILL.md`) before it lands.

## 3. Excuses become GitHub issues

- One issue per shortcut. Several comments that excuse the same shortcut share one issue.
- Title: `Comment debt: <the shortcut, in plain words>`. Body: where it is (path and symbol), the deleted comment quoted, why it is a shortcut, and what a proper fix looks like. Humanize the prose. Label `enhancement`, or `bug` when the shortcut misbehaves today.
- The repo is public. A shortcut with security impact gets no public issue; list it in the PR description for the owner instead.
- Draft the issues while you work and create them with `gh issue create --title … --body-file … --label …` once the diff is final. Link every issue in the PR description.

## 4. Delete

- Remove the whole comment. A JSX `{/* … */}` goes with its braces, a trailing comment goes with the spaces before it, and a comment-only line goes with its line break.
- Change nothing else. No renames, no refactors, no "while I'm here". If a name only makes sense with its comment, the comment is a decision record or a tautology, never a reason to edit code in this pass.
- Never delete a directive.

## 5. Gates

```bash
bun check:comments --write-baseline        # lock in the shrink; entries only go down
bun check:comments --same-code             # every changed file holds the same code as the merge base
bunx @biomejs/biome check --write <touched files>
bunx tsc --noEmit                          # when web files changed
bun run test <touched folders>
(cd apps/mobile-flutter && dart format <touched files> && flutter analyze)   # when Dart changed
(cd apps/mobile-flutter && flutter test <touched test folders>)
bun check:structure                        # files shrank; --write-baseline if it reports stale entries
```

`--same-code` strips comments (a JSX `{/* … */}` with its braces) and layout from each changed file and compares the result with the merge base. A file it reports either lost or gained code, or the formatter re-wrapped something (JSX parentheses, for example); read those diffs by eye before going on.

If the check misreads a file (a string, regex or JSX text counted as a comment, or a comment missed), fix the lexer in `scripts/ci/check-comments/`, add the case to the tests in `scripts/ci/check-comments/lex/__tests__/`, and say so in the PR.

## 6. Report

The PR description gives the slice, the ledger totals per category, the ADRs added or extended, the issues filed, any security-sensitive shortcut held back from a public issue, and the comment lines removed (`git diff --stat` on the slice, or the baseline before and after).
