# Code Review Rules

Read by `/kship`'s local review passes, by Claude's review in CI, by Claude Code's built-in reviewers (through the root `REVIEW.md`) and by the Codex GitHub reviewer; the "Code Review Rules" heading in `AGENTS.md` points here. Drawn from 130 Codex threads on PRs #414–#463 and the 38 fix PRs that repaired an earlier PR between 2026-07-15 and 2026-10-19. Humans judge every finding.

**Report shape.** Start with a count ("3 findings, 1 P1") or say plainly that there is nothing to fix. Every finding names `file:line`, the input or caller that reaches it, and what the user sees. When a bug is a pattern (a missing deadline check, a substring match, an unhandled null), list every site in the diff in that one finding: we fix the class in one round, never one site per round (#430 took five rounds for one deadline class).

**Severity.** P1 only when a user sees a wrong number, data is lost or leaks, a trust boundary breaks, a request crashes or prod goes down. Docs, module placement and naming are never P1. Tag `Pre-existing` when the faulty path is on main unchanged; name it, do not block the PR on it.

**Do not report.** Style and formatting (`bun fmt`, `bun lint` and `bun check:structure` own them). That a test "will fail" unless you ran it. Changes to what a telemetry counter means. Intermediate streaming state when the final value is authoritative. Dual-write or rollback machinery for this beta app. Claims about data the code does not read (the pipeline reads the migrated `food_*` rows, not `data/*.csv`). Generated files: `CHANGELOG.md`, `.release-please-manifest.json`, `bun.lock`, `file-size-baseline.json`, `comment-baseline.json`, `supabase/migrations/meta/*_snapshot.json`, `lib/brand/illustrations/`.

**What failure looks like here (hunt these first).**
- Prod is not dev: DB pool 2 (8 in prod), the free 500 MB database, Cloud Run scale-down can interrupt background work, rate limits on a workflow's first prod run, the Supabase email hook's response contract. A PR touching infra, migrations, boot or workflows must say what differs in prod and whether the path ran there (#264, #302, #431, #443, #458).
- Null is not zero: a missing macro, micronutrient or unsaved card must not read as 0 (#306, #419/#420, #451).
- Identity and order: items keyed by name or index break on reorder, duplicates and same-name dishes (#218, #265, #426).
- Auth-state transitions: sign-out, token refresh and the signed-out shell must not fetch, 401 or leak across accounts (#232, #235, #434/#435).
- Text matching: every keyword test uses word boundaries (`miến` matched `miếng` and shipped null macros, #247); compare NFC/NFD-normalized strings (#424, #426); never unaccent Vietnamese (`AGENTS.md` §7).
- Parity: a user-facing string or behavior added on web exists on Flutter and in both `messages/` locales, and the other way round (#447, #453). Layout on a device cannot be judged from source: ask for the screenshot.
- Migrations: a new table or vector column states rows × bytes against the 500 MB plan (#431).
- Checks that decide what passes: `main` requires the `CI passed` check, so a weakened check is how a failing change merges. When a PR edits `.github/workflows/`, `.github/actions/`, `.githooks/`, `scripts/ci/`, `scripts/dev/push-gates/`, `scripts/dev/guards/` or `.claude/settings.json`, report every check it loosens, skips or deletes, unless the PR description says that is its purpose.
- Security: the classes in `docs/LESSONS.md` keep coming back: a check on one path but not its siblings, a shared budget charged before the caller's own, an undo path (remove, sign-out, delete) left open, a user-settable value trusted. Report every site of the class (#332 → #528).

**AI pipeline (`lib/ai/prompts/`, `lib/ai/pipeline/`, `lib/ai/matching/`).** Two kinds of finding:
- Code bugs, fixed in the PR with a test: a keyword matched without a word boundary, two prompt rules that contradict, wrong arithmetic in a rule ("half of 400 g" must be 200 g, #441), deadlines, cancellation, dropped fields, raw/cooked mass conversion, provider routing.
- Food judgment, never patched on a reviewer's word: which term belongs in a liquid-dish list, whether "iced tea" implies sugar, how a count splits across parts, which row state a food should pick. State it as a meal text plus the expected outcome; the author files it as a Meal Arena case, and the PR changes behavior only when the arena shows the case failing and the change fixing it without a regression elsewhere (`/kship` 6c). The one such patch made without a measurement made results worse and was reverted (#428).

**Our replies.** `Fixed in <sha>.` · `Not changing: <traced reason>.` · `Eval case: <case id>.` · `Pre-existing: <ttr task>.` Every thread is answered and resolved before merge; GitHub requires conversation resolution on `main`.
