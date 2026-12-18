# Review tiers

Every PR gets a tier from the paths it changes, never from who wrote it. The tier
sets what the owner reads before merging, what evidence the PR carries and, for the
low tier, how many reviewers a round has. It never stops review early: every tier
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

The low paths hold no product code, so a PR that is low by path gets a review with
fewer reviewers, and the Neon quota goes to the PRs that can break the app. A visible
change, such as a public docs page, still carries its screenshots.

- Local: one reviewer per bug round (`.claude/skills/kship/review.md`), and no
  structure or regression pass.
- On the PR: Claude and Codex. Neon sits out, also as a stand-in for a reviewer that
  cannot run.
- Rounds continue as in every tier: another one runs while the last found a bug we
  fixed.

The short loop goes by the tier from the paths. A fix-forward PR "reviewed as low"
(below) changes what the owner reads, not who reviews it.

## Unattended merges

One kind of PR may merge without the owner: the daily security patch PR
(`fix/security-patches-*`). It merges only when, on its current head, CI is green,
Claude's receipt is clean, every Neon reviewer ran and found nothing, every thread is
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
