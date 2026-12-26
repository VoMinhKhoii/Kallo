---
name: kship
description: |
  MANUAL TRIGGER ONLY: invoke only when the user types /kship (renamed from /ship, which
  Claude Code 2.1.330 took for its own built-in). Takes local changes to a merge-ready draft
  PR: explicit staging, a branch, a conventional commit, a local cross-model review before
  the first push, the pre-push gate, evidence that the change works, a draft PR, CI fixing
  and PR review rounds with Claude, Codex and Gemini 4 Neon. Every finding is judged against
  what the change was for, so review does not widen it. Use when the user says "ship this",
  "commit and PR", "push and open a PR" or anything that means taking local changes to a
  reviewable pull request.
allowed-tools:
  - Bash
  - Read
  - Write
  - Edit
  - Glob
  - Grep
  - AskUserQuestion
  - Agent
---

# Ship

Local changes to a draft PR with green CI, a clean last review round on the current head, and
every thread resolved or left open by the user. Reviewers are second opinions; we decide.

Read `review.md` (next to this file) before the first review round and `evidence.md` before
Phase 3c. `K` is `"$CK"/.claude/skills/kship`.

`docs/REVIEW_RULES.md` sets what counts as a finding. On a PR that touches `lib/ai/prompts/`,
`lib/ai/pipeline/` or `lib/ai/matching/`, sort every finding with `pipeline-findings.md` first, in
local rounds too: food judgment goes to the arena, not into a patch.

## Phase 0: Check

`gh auth status` passes and `git status` shows something to ship. Otherwise stop and say so.

## Phase 1: Stage

Stage explicit paths, the files this session changed. Never `git add -A` or `git add .`: the
checkout is shared, and a blanket add once pushed 67 of the user's untracked files. Ask before
adding to a partly staged tree or adding untracked files you did not create. Check `git diff
--cached --stat`, and that every file in `git diff --cached --diff-filter=D --name-only` is a
deletion you meant.

Reread the staged diff against what the user asked for and take out what they did not.

## Phase 2: Branch

On `main`, create `<type>/<short-kebab-slug>`, at most 40 characters. On a feature branch, keep it.

## Phase 3: Commit

Conventional Commit, subject of at most 72 characters, a body only when the why is not obvious.

## Phase 3b: Local review (every PR, before the first push)

Docs-only and test-only PRs included; #630 skipped it and said nothing. A round that already ran on
this exact commit with the same brief (for example in `grill-your-own-work`) counts as round 1.
A low-tier PR (`node scripts/dev/risk-tier/risk-tier.mjs`) runs step 1 with one reviewer and
skips steps 2 and 3 (`docs/REVIEW_TIERS.md`).

1. Write the brief, then run up to three bug rounds (`review.md`). Each runs only if the one
   before found a bug we fixed.
2. **One Fable structure review** of the branch:
   ```bash
   "$K"/claude-pass.sh claude-fable-5-2 "$CK" <sha> $SCR/structure.md "$K"/claude/structure.md $SCR/review-brief.md
   ```
   Take a finding only when it is about lines this branch changed, keeps behavior the same and
   does not add product lines overall. Commit separately (`refactor: ...`).
3. **One Fable regression check** if step 2 changed anything. The pass file's Scope starts at the
   commit the structure review saw:
   ```bash
   "$K"/claude-pass.sh claude-fable-5-2 "$CK" <sha> $SCR/regression.md "$K"/claude/regression.md $SCR/review-brief.md $SCR/pass-regression.md
   ```
   On a regression, revert that restructuring.

If Fable cannot run, say so under Evidence and go on.

## Phase 3c: Evidence

Pick the evidence that fits the change from `evidence.md` and produce it before the first push. For
a change a user can see, `docs/REAL_RUN_EVIDENCE.md` has the scripts:

- **Web:** `bun run dev` from the branch's checkout, then `scripts/dev/evidence/capture-web.mjs` on
  every route the change reaches.
- **iOS:** `tool/run_dev.sh`, `drive-ios.mjs` (by label, never by coordinates), `capture-ios.mjs`.
- **Publish:** `node scripts/dev/evidence/publish.mjs $SCR/evidence` prints the image Markdown. The
  repo is public: never upload a screen with a real person's data.

A clean capture report means nothing crashed. Look at every screenshot (downscaled, `AGENTS.md` §8).

## Phase 4: Push

`git push -u origin <branch>`. The pre-push hook (`.githooks/pre-push`) runs CI's fast gates. Fix what
it refuses; never `--no-verify`. If the remote branch moved, `git fetch` and look: rebase onto our own
earlier commits, but stop and ask when they are someone else's. Never force-push without confirmation.

## Phase 5: Draft PR

`node scripts/dev/risk-tier/risk-tier.mjs` prints the tier; `docs/REVIEW_TIERS.md` says what each tier
carries and when a fix-forward PR is reviewed as low. Fill every section of
`.github/PULL_REQUEST_TEMPLATE.md`, then:

```bash
gh pr create --draft --base main --label "risk:<tier>" --title "<conventional title>" --body-file $SCR/pr-body.md
```

- **Changes** ends with the latest `product lines changed` line from `scope.sh` (add it after review round 1), the finding behind anything review added, and
  `Not in this PR`: real problems found and left alone.
- **Evidence** has 3c's output plus each review round: who ran, how many findings, what did not run.
- **Regression of** is never blank. It is how fix-forward breakage gets counted.

## Phase 6: CI and review loop

**6a. CI.** Wait with your harness's PR watch if it has one (`watch_pull_request` in T3 Code), otherwise
with `gh pr checks <pr> --watch` in the background. Still pending after 20 minutes: tell the user.

**6b. Failures.** Read `gh run view <run-id> --log-failed` and fix the cause. When the diff cannot
reach the failure, name the test or step and run `node scripts/dev/rerun-passes/rerun-passes.mjs`,
which lists the steps that failed and then passed on a rerun in the last 14 days. Rerun the job
once; a second failure is real. A rerun that passes goes under `Not in this PR` with the test and
the run, and when the list already had the same test (the same error line, when the log names no
test), the hand-off says it is flaky and needs a fix of its own. Never quiet a check with a skip,
a sleep or a retry. If `main` fails the same way, stop and tell the user; don't fix `main` from
here. A check the repo lacks is a suggestion for the end, not a commit.

**6c. Review rounds.** Every tier, on the pushed head with CI green (`review.md`). Don't push while a
round is running.

**6d. Other comments** (CodeRabbit, gemini-code-assist, people). Read them with `gh pr view <pr> --comments`. Same scope check as a reviewer's
finding. When two ask for opposite things, pick one and say why on the other.

**6e. Done when** all checks pass, the last round on the current `HEAD` found nothing we fix (or the
user accepted an open dispute), the evidence still matches `HEAD`, and `pr-review.sh threads` prints
nothing except such a dispute. `node scripts/dev/pr-images/pr-images.mjs <pr>` must not warn about a
missing or outdated screenshot. Any push starts again at 6a.

## Phase 7: Hand off

```text
PR ready for review: <url>  (draft, <branch>)
Tier:      <tier, and what the owner reads>
CI:        green<; passed on a rerun: <test>, <already on the list | first time>>
Local:     <rounds, who, findings>
PR review: <rounds, who>; <clean | open dispute: thread> on <sha>. Fixed <n>, rejected <n>
Scope:     <lines when review started> to <lines now>; left out: <n>
Evidence:  <what was shown>; not run: <what and why>
```

Then ask whether to mark it ready (`gh pr ready <pr>`). Never without a yes.
