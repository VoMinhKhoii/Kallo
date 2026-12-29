# Review tiers

Every PR gets a tier from the paths it changes, never from who wrote it. The tier
sets what the owner reads before merging, what evidence the PR carries and, for the
low tier, a shorter loop. It never stops review early: every tier
loops until the reviewers scheduled for a round find nothing to fix on the current
head (`/kship` 6c).
`node scripts/dev/risk-tier/risk-tier.mjs` prints the tier of the current branch;
`/kship` runs it and puts the result in the PR body and a `risk:<tier>` label.

The high-risk paths come from where fixes landed between 2026-07-15 and
2026-10-19: 38 of 79 fix PRs repaired a defect an earlier PR had shipped, and the
costly ones sat in auth and email (signups rolled back for 22 days), billing, the
meal pipeline, migrations and deploy settings.

| Tier | Paths | Agent review | Owner |
| --- | --- | --- | --- |
| **High** | the database (migrations, schema, client and pool); auth, session, redirects and email, including Supabase auth config and admin authorization; security infrastructure (rate limits, crypto); billing and entitlements (web pricing and checkout, webhooks, admin premium grants, the Flutter paywall and subscription screens); account export, deletion and privacy consent; CI, deploy and release (workflows, `scripts/ci`, `next.config`, release-please, iOS signing); the AI meal pipeline (`lib/ai/{pipeline,matching,portion,provider,prompts}`, `app/api/analyze-meal`) | Full `/kship` loop. Evidence says what ran and names what was not exercised in a real environment (device, browser, prod-like service, scratch database) | Reads "How to review", which names the decisions only the owner can make and the few diff excerpts worth reading |
| **Medium** | Everything else | Full `/kship` loop | Reads the "How to review" section and the evidence, not the whole diff |
| **Low** | Only docs, agent skills/agents/commands, tests, eval and bench scripts | The short `/kship` loop below | Merges on green |

At any tier, a change a user can see carries screenshots from a real browser or
simulator, or says why it could not run (`docs/REAL_RUN_EVIDENCE.md`, `/kship`
Phase 3c).

A test file under a high-risk folder (`__tests__/`) does not make a change high.
The exact path rules are in `scripts/dev/risk-tier/risk-tier.mjs`. Change them
there, with a test, when a new area starts producing fixes.

## The short loop for the low tier

The low paths hold no product code, so a PR that is low by path gets a shorter loop,
and the Neon quota goes to the PRs that can break the app. A visible change, such as
a public docs page, still carries its screenshots.

Who reviews each round is the low-tier row in `.claude/skills/kship/review.md`. Which
passes run is `/kship` Phase 3b.

The short loop goes by the tier from the paths. A fix-forward PR "reviewed as low"
(below) changes what the owner reads, not who reviews it.

## Unattended merges

One kind of PR may merge without the owner: the daily security patch PR
(`fix/security-patches-*`). It always runs the full `/kship` loop, never the short
one, and merges only when, on its current head, CI is green, Claude's receipt is
clean, every Neon reviewer ran and found nothing, every thread is
resolved, the branch is not behind `main` and nothing waits on an owner decision. A
reviewer that was refused, crashed or timed out leaves the PR a draft. It never
deploys.

Every other PR waits for the owner, whatever its tier and however green it is.

## Fix-forward fast path

A fix PR is reviewed as low (the owner merges on green) when all of these hold:

- its "Regression of" field names a PR merged in the last 14 days;
- its product code stays within files that PR touched; new tests and docs are fine;
- its own tier is not high.

Its Risk tier section says both, e.g. "medium by path, reviewed as low: fix-forward
of #N". A fix to a high-risk path is reviewed as high, however small.

## Regression of #

Every PR body has a "Regression of" field. A fix for something an earlier PR broke
names that PR; anything else says "none". The count of PRs naming a PR merged in
the previous 14 days is the guardrail for loosening review: if it rises, review got
too light. Reverts cannot serve as that guardrail, because breakage here is fixed
forward, not reverted.

`node scripts/dev/regression-of/regression-of.mjs` prints that count and the fix PRs
behind it. A field that starts with "none" counts as none, whatever PR numbers follow.

`.github/workflows/review-guardrail.yml` runs the script every Monday at 08:00 Vietnam
time, and the run fails when the count is over a limit. The limit comes from the count
taken on 2026-12-19, just before the low tier got its short loop: 7 fix PRs among 67
merged (`BASELINE` in the script). The script scales that rate to the number of PRs
merged in the window and adds two standard deviations, about as far as chance moves the
count from one window to the next. With 73 PRs merged the limit is 12, so the 13th fix
PR fails the run. GitHub notifies whoever created the workflow or last changed its
schedule.

On a red run, read the fix PRs it lists. Paths that keep showing up move to a higher
tier in `scripts/dev/risk-tier/risk-tier.mjs`; a bug class that keeps showing up gets a
line in `docs/REVIEW_RULES.md`.

## Reruns that pass

A check that fails and then passes on a rerun, with no change to the code, is flaky.
Each rerun costs a few minutes, so the check stays broken: from 2026-11-04 to
2026-11-30 `dashboard_cache_test.dart` failed in ten Flutter CI runs that passed on a
rerun, and it got its first fix (#630) only after a run on `main` failed on both
attempts.

`node scripts/dev/rerun-passes/rerun-passes.mjs` lists, for the last 14 days, the job
steps that failed in the attempt before a run passed, with each run and the failing
test lines from its log. The shards of one job count as one step. Cancelled jobs are
left out, because a newer push cancels jobs too, and so is `CI passed`, which only
reports the other jobs. The script asks GitHub for one day at a time because a filtered
run list stops at 1,000 results, and a fortnight here has had up to 840 successful runs.
It asks for each job log with `--allow-escape-sequences` first and without it second:
the `gh` on GitHub's runners refuses to print a log that has colour codes unless it gets
the flag, and `gh` 2.89 does not know the flag.

`.github/workflows/review-guardrail.yml` runs it every Monday as well, and the run
fails when one step did this in two or more runs (`LIMIT` in the script). On a red run,
find the cause of the test it names (`root-cause-first`) and fix it in a PR of its own.
A check that has been fixed drops off the list within 14 days. `/kship` 6b reads the
same list before it reruns a job.

## Answers to reviewers

Every review thread gets one of the replies in `docs/REVIEW_RULES.md`: "Fixed in",
"Not changing:", "Pre-existing:" or "Eval case:". A reviewer whose threads mostly end
in "Not changing" costs more than it finds, because the author is usually an agent and
traces each finding before turning it down. From 2026-12-16 to 2026-12-30
gemini-code-assist opened 94 threads: 13 were answered "Fixed" and 63 "Not changing".
Claude's review in CI opened 29 in the same days, and 26 were answered "Fixed". Nothing
counted the answers, so nobody saw the gap.

`node scripts/dev/review-answers/review-answers.mjs` counts, for each bot that opened
a review thread in the last 14 days, how its threads were answered. A thread is an
inline review comment with its replies. The answer is the first reply from another
account, sorted by how it starts: `other` starts some other way, and `unanswered` has
no reply yet. Threads a person opened are left out. So are the reviews `/kship` posts
as one PR comment (Neon, and Astra or Claude run locally), which have no threads.
`github-actions` is Claude's review in CI and `chatgpt-codex-connector` is Codex on
GitHub.

`.github/workflows/review-guardrail.yml` runs it every Monday as well. The run fails
when a reviewer got more "Not changing" answers than "Fixed" ones, counting only
reviewers with at least ten of the two together (`MIN_JUDGED` in the script). On a red
run, read that reviewer's threads in the PRs under `notChangingIn`. If it keeps raising
one kind of finding we turn down, add the rule where it reads its instructions
(`docs/REVIEW_RULES.md` for Claude and Codex). If its findings are spread thin, the
owner decides whether it stays on the repo.
