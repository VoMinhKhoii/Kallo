# Review rounds

Phase 3b (local, before the first push) and Phase 6c (on the PR) run the same kind of round.
`K` is the folder this file is in, `CK` the branch checkout's absolute path, `SCR` your
scratchpad.

## Who reviews

| You are | Local round 1 | Local rounds 2, 3 | PR rounds 1, 2 | PR round 3 on |
|---|---|---|---|---|
| Claude | Neon + Astra | Neon | Claude + Codex + Neon | Neon |
| Neon (`agy`) | Claude + Astra | Claude | Claude + Codex + Neon | Claude |
| Codex | Claude + Neon | Claude | Claude + Codex + Neon | Claude |
| Anyone, on a PR that is low by path | Astra (Claude when Codex wrote the change) | The same reviewer | Claude + Codex | Claude + Codex |

The last row is the short loop in `docs/REVIEW_TIERS.md`. A medium-by-path fix-forward PR
"reviewed as low" uses its author's row.

Any Codex run we start is `gpt-6.2-astra`, pinned in `astra-review.sh`. Never swap in Sol,
Terra or an older Astra. `@codex review` on GitHub runs whatever model OpenAI sets, so report
it as "Codex (GitHub)", not as Astra. Outside the low-tier row, Astra sits out later rounds because testers of 6.2
report that it widens scope and guards against cases nobody hits when it reviews in a loop.

Start a round's reviewers on the same commit and wait for all of them. Judge the findings
together, fix once, push once. A round is clean when every reviewer that ran is clean.

## The brief

Write `$SCR/review-brief.md` before round 1. When you start that round, fill in `Frozen` and
correct anything the branch has outgrown. Neither `Intent` nor `Frozen` changes after that.

```text
Base: origin/<base>
Frozen: <HEAD when round 1 starts>
Intent: <what the user asked for, in one or two sentences>
What changed: <behavior before, after, and why; 2-4 sentences>
Where it could break: <2-5 places, each with a path and the invariant to check>
Out of scope: <what was left alone on purpose>
```

If writing "Where it could break" turns up a bug, fix it first.

Every round after the first gets its own `$SCR/pass-<name>.md` with an "Already answered" list
(each earlier finding with the reply it got) and
`Scope: git diff <last-reviewed-sha>..HEAD`. Round 3 has no `Scope:` line: it reviews the whole
branch.

## Run a reviewer

Record `git rev-parse HEAD` first: that is `<sha>`. Run in the background and wait for the
task notification, never a foreground `sleep`. Leave the pass file out in round 1.

**Astra**
```bash
"$K"/astra-review.sh "$CK" <sha> $SCR/astra-<name>.md "$K"/astra/review.md $SCR/review-brief.md [$SCR/pass-<name>.md]
```

**Neon**: four reviewers, then one validator per finding.
```bash
"$K"/neon-review.sh find "$CK" <sha> $SCR/neon-<name> $SCR/review-brief.md [$SCR/pass-<name>.md]
# merge duplicates from the four find-*.md files; write each finding to $SCR/neon-<name>/F<n>.md
# no Neon findings: skip verify
"$K"/neon-review.sh verify "$CK" <sha> $SCR/neon-<name> $SCR/review-brief.md $SCR/neon-<name>/F*.md
```
A finding counts only when its `F<n>.verdict.md` starts with `VALID`.

**Claude, locally** (where `claude-pass.sh` is present):
```bash
"$K"/claude-pass.sh claude-opus-5-5 "$CK" <sha> $SCR/claude-<name>.md "$K"/claude/review.md $SCR/review-brief.md [$SCR/pass-<name>.md]
```

**Claude and Codex, on the PR**: one comment each. The first line is exactly `@claude review`
or `@codex review`.
```text
@codex review

**Review commit:** <full HEAD sha>
**Intent:** <from the brief>
**Check in particular:** <path: invariant>, ...
**Out of scope:** <from the brief>
Report only bugs that something in the codebase reaches today and that this diff introduces
(including in unchanged code that reads what it changed) or that leave the Intent unmet. No hardening, extra validation, refactors or
test requests. No findings is a fine answer.
```
Later rounds add the "Already answered" list and `Round <n>. Review git diff
<last-reviewed-sha>..HEAD and the callers it changed.` (round 3: `Review the whole branch.` and the "Step
back" section).
Then poll in the background:
```bash
"$K"/pr-review.sh receipt <pr> <sha>    # claude: and codex: verdicts for <sha>, then inline findings
```
Claude's job can take 50 minutes; Codex usually takes 2-10. `clean` / `No major issues found`
and `<n> findings` are verdicts. An approval of an older commit, a 👍 or silence is not.
`incomplete, <n> findings` means Claude could not read the whole change, and its receipt on
the PR lists why. Judge the findings it did post; the round is not clean.

**Post local results on the PR.** In 6c, a review that ran on your machine becomes a PR
comment: `**Gemini 4 Neon review** of <full sha>: <n> findings` (or `**Codex review (local,
gpt-6.2-astra)**`, `**Claude review (local)**`), then one line per finding with `path:line`,
severity, claim and what we did. A reviewer that already reviewed this exact commit locally is
not run again; post that result.

## When a reviewer cannot run

1. `FAILED`, a non-zero exit, an empty file, or output that is not a review: rerun once. After a Neon refusal
   the rerun may add a read-only command, or a folder without secrets, to `NEON_READ_ONLY` in
   `neon-review.sh`. Never add a folder that holds credentials or env files (`~/.gemini`
   itself, `~/.claude`, `~/.codex`, `~/.ssh`, `~/.config`, `~/.aws`, any checkout).
2. `QUOTA`, `MISSING`, `exit quota` or a usage-limit reply: don't retry.
3. `@codex review` failed, or no verdict after 20 minutes (the bot is not connected to every
   repo): run Astra locally on that commit and post it. Don't ask the bot again in this
   `/kship`.
4. `@claude review` failed, or no receipt after 50 minutes: look at
   `gh run list --workflow claude-review.yml --limit 1`. The comment only counts from an owner,
   member or collaborator. Treat Claude as unable to run in this round. The same goes for an
   `incomplete` receipt, unless a narrower range in the request would get past what it lists:
   then ask once more with that range.
5. In a round with other reviewers left, go on with them. With none left, use the first that
   runs: Neon, Astra, Claude, skipping the family that wrote the change until last. On the
   low-tier row Neon never stands in, and a local round with no reviewer left goes to 6.
6. Nobody can run: say so under Evidence and, on the PR, stop and hand it to the user.

Say on the PR who did not run and why. A review that did not run is never a clean pass.

## Judge every finding

Findings are claims. Read the code and trace it yourself, then put it through the scope check
before touching anything:

1. Does something in the codebase reach it today?
2. Is it ours? Yes when the base commit gets it right and `HEAD` gets it wrong, even if the wrong
   result is in a file the diff did not touch. Also yes when it leaves the `Intent` unmet: a
   boot fix that still shows the wrong screen on boot is not done.
   Astra labels each finding `introduced` or `same flow`. A `same flow` bug is ours only when the
   `Intent` covers it.
3. Does it break the `Intent`, something that worked before, or a written repo rule?

| Answers | Do |
|---|---|
| Three yes | Fix it. |
| Reached, but not ours | `Not in this PR`: one line in the PR body, reply `Pre-existing: <where it is tracked>`. If it loses data or is a security hole, tell the user now. |
| Nothing reaches it | Reject it with the path you traced. |
| The fix needs a product or design call, or about 50 lines of restructuring | Ask the user. In 3b, list it in the PR body as the owner's decision and go on. |

**Keep the fix smaller than the bug.** Correct or delete the wrong line before adding one. A
fix that adds a guard, fallback, retry, option, abstraction or file needs a test that fails
without it and goes through the real caller. If you cannot write that test, nothing reaches
the bug: reject the finding.

**Fix the class, inside the change.** Search the lines this branch changed, and the code it
broke, for the same mistake and fix every site in this round. Where the base commit already had
it and the `Intent` does not cover it, it goes under `Not in this PR`.

**Commit each round's fixes** with explicit paths (`fix: address review round <n>`), then
measure:
```bash
"$K"/scope.sh origin/<base> <Frozen sha>
```
On `OVER`, look at what review added and take out what the `Intent` does not need. For what
stays, the PR body names the finding behind it. Never raise `Frozen` to get `ok`.

If the brief named a risk no reviewer mentioned, check it again yourself.

## Iterate

A round that found nothing we fix ends the loop. Otherwise start the next one.

Before round 3, list the findings so far by class. If they share a cause, change the approach
instead of adding cases; undoing the last fixes counts. Round 3 reviews the whole branch, with
a "Step back" section in its pass file: the classes, the shared cause, and what changed.

- **Local:** three rounds at most. If round 3 still found a real bug, fix it and run one more
  diff-only pass on that fix; the PR rounds cover the rest.
- **PR:** go past round 3 only while rounds find bugs that pass the scope check. Two rounds in
  a row that only find problems in the previous round's fixes mean the fixes are the problem:
  revert to the simpler version.

Stop and put both positions to the user when a reviewer raises a finding again that we
rejected with evidence. Don't change code to quiet a reviewer.

## Threads

Every thread gets a reply (`Fixed in <sha>.`, `Not changing: <reason>.`, `Pre-existing: <where>.`,
or another the repo's review rules define) and is resolved before the next round. A dispute the user is deciding, or chose to leave
open, stays open and is named in the hand-off.
```bash
"$K"/pr-review.sh threads <pr>
"$K"/pr-review.sh reply <pr> <comment-id> "Fixed in <sha>."
"$K"/pr-review.sh resolve <thread-node-id>
```
If Codex answers a thread with a commit on its own branch, treat it as a suggestion. Never
merge or cherry-pick that branch.
