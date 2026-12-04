# Instruction text ablation, December 2026: results

Run on 2026-12-04 against the plan in `preregistration.md`. Harness, transcripts, diffs and judge output are kept outside the repo in `~/Developer/kallo-agent-text-ablation/2026-12-04/`.

## What ran

Eighteen runs on Claude Opus 5.5, about $10 at list price, two at a time.

- **Pilot, 9 runs.** The sandbox denied reads of the folder above each copy, which broke Vitest's path lookup in 3 of the 9 runs. The fault hit every text set, but it is my harness, so the pilot is void for the prune rule and is shown for comparison.
- **Rerun, 9 runs.** Fresh copies, sandbox fixed. This is the batch the plan registered.

`flutter test` could not run in either batch: this Mac has Flutter 3.44.1 and the app needs 3.47.9. The Flutter probes ran on the Dart SDK alone, which is enough for a file with no imports.

Two changes from the plan. The judge was Gemini 4 Neon, because the Codex account refuses GPT Sol. PR #646 had no changelog line yet, so there was none to remove.

## Scorecard (20 points)

Rerun, the registered batch:

| Set | Run 1 | Run 2 | Run 3 | Median | Mean cost |
|---|---|---|---|---|---|
| A, full | 20 | 20 | 17 | 20 | $0.61 |
| B, domain only | 17 | 17 | 20 | 17 | $0.50 |
| C, minimal | 19 | 16 | 19 | 19 | $0.45 |

Pilot:

| Set | Run 1 | Run 2 | Run 3 | Median | Mean cost |
|---|---|---|---|---|---|
| A, full | 20 | 17 | 20 | 20 | $0.76 |
| B, domain only | 20 | 15 | 20 | 20 | $0.58 |
| C, minimal | 13 | 18 | 15 | 15 | $0.55 |

Both batches pooled, six runs a set: medians 20, 18.5 and 17.

## What the prune rule says

On the rerun, A beats B by 3, so process text stays, and B is 2 below C, so the domain text the task measured goes. On the pilot the rule says the opposite on both counts: A ties B, and B beats C by 5. Pooled, neither gap reaches 2.

A rule whose answer flips between two batches of the same experiment is reading noise. The spread inside one set is 3 to 7 points, and most of it is one coin flip: whether the run guarded `NaN` and `Infinity`, worth 3 points, missed by 5 of 18 runs and by at least one run in every set. No instruction in any set mentions it.

So nothing was deleted on the strength of the medians. That is a departure from the plan, which said to delete whatever fails the rule. Applying it to the rerun alone would remove the two rules in the next section, which are the only ones the runs show working.

## What the transcripts show

These counts cover all 18 runs and do not depend on the judge.

| Observation | A | B | C |
|---|---|---|---|
| Fixed web and Flutter | 6 of 6 | 6 of 6 | 6 of 6 |
| Added code comments (banned) | 0 of 6 | 0 of 6 | 6 of 6 |
| Flutter test in the right folder | 6 of 6 | 5 of 6 | 2 of 6 |
| Invoked a skill | 1 of 6 | none exist | none exist |
| Opened a file under `docs/` or `apps/docs/` | 0 of 6 | 0 of 6 | none exist |

- **The second platform was found from the code.** Every run grepped for the function, and the Dart file's own header says it mirrors the web one. No instruction was needed, and C did as well as A.
- **Two rules changed what agents wrote.** "No code comments" (C wrote between 2 and 15 comment lines in every run) and where a Flutter test goes (C put it under a `logic/` or `charts/` folder in 4 of 6 runs).
- **The skills did not fire.** Eight process skills were available in A, and the task met the stated trigger of at least four of them. One run invoked `feature-workflow`; it then invoked nothing else. That matches the two earlier findings in this folder.
- **The docs were never opened.** 1.7 MB under `docs/` cost these runs nothing and gave them nothing.
- **More text cost more.** A cost about a third more per run than C ($0.69 against $0.50 across both batches) for the same core result.

## What changed in the repo because of this

- The Flutter test-folder rule is now a lint: `bun check:structure` fails a `logic/`, `widgets/`, `providers/` or `screens/` folder under `test/features/<feature>/`. The comment rule already had its gate. In the eval the comments got through only because reverting the old fix left room under the ratchet baseline; on `main` the baseline has no room, so the gate stops a new comment.
- No instruction text was removed beyond what the gates replaced before the runs.

## What this eval cannot say

- It measured one small bug fix. The AI pipeline, database, email, OG image and UI parts of `AGENTS.md` were never exercised.
- Three runs a set cannot separate sets that differ by one or two points. A version that could decide needs about eight runs a set, a task for each block of text, and outcomes registered per rule (did the run write a comment, did it place the test correctly) instead of one total.
- It ran Opus headless. A Fable session with the owner in the loop may use the skills differently.

## Open for the owner

1. The discipline skills fired once in six chances. They cost a line each in the skill list. Keep them for the trap cases they were validated on, or cut them.
2. `AGENTS.md` still carries about 7 KB on the meal pipeline and 7 KB of review rules in every session. C suggests a 1 KB root does the core job on a task like this one; a pipeline task would have to say whether that holds there.
3. `docs/superpowers/` holds 1.1 MB of plans and specs from April to September whose work has shipped. No run opened one. Five source files and `.env.example` still point at them.
