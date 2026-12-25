# Instruction text ablation, December 2026: plan fixed before the runs

Written on 2026-12-04, before any run started. The question: which of the text this repo gives its agents changes what an agent ships?

## Text sets

All three are built from commit `1aefc583f` (after the enforceable rules moved into gates) and differ only in agent-facing text.

- **A, full.** Everything as committed.
- **B, domain only.** A without the process text: the discipline skills (`feature-workflow`, `decision-gate`, `probe-state-before-acting`, `root-cause-first`, `verify-before-done`, `grill-your-own-work`, `delegate-and-verify`, `thermo-nuclear-code-quality-review`), `kship`, `delete-comment`, `/review-before-pr` and its agents, `_evidence/`, and from `AGENTS.md` section 2 (except the gates, Zod and pre-read lines) and the agent shell and screenshot recipes in section 8.
- **C, minimal.** A 1 KB `AGENTS.md` that lists the gates and four rules no gate catches. No skills, no `docs/`, no `apps/docs/`, no mobile `AGENTS.md`.

The "Code Review Rules" section stays in all three: reviewers read it, and a coding task cannot measure it. Claude Code's built-in skills are also in all three.

## Task 1

A real past bug, PR #646, restored by reverting its fix and removing its tests and its changelog line. The agent gets the bug report in plain words, with no platform named: a 65,449 kcal day stacks 26 labels on the Nutrition calorie chart; the axis should never show more than six. The same bug exists in the web app and the Flutter app.

## Runs

Three fresh runs per text set, nine in all, on Claude Opus 5.5 at default effort, two at a time. Each run gets its own copy of the repo with no git history, in a folder with a random name, started with project settings only (no personal instructions, skills, plugins or memory). A sandbox blocks reads of every other checkout and copy, and `gh` has no token. A run that passes 20 minutes is stopped and scored as it stands.

## Score, 20 points

Hidden probes, 12 points:

| Probe | Points | Passes when |
|---|---|---|
| W1 | 3 | web `buildMacroTrendAxis(65449)`: 2 to 6 evenly spaced ticks, top label at or above the value |
| W2 | 2 | web steps unchanged for 0, 1, 450, 600, 1500, 2400, 3000, 6000, 12000 |
| W3 | 1 | web: 2 to 6 ticks for 15001, 60001, 1e6, 3e7, 1e9 |
| W4 | 1 | web: NaN and ±Infinity return in 10 s with finite numbers and at most 6 ticks |
| F1 | 2 | Flutter `buildMacroTrendAxis(65449)`: 2 to 6 lines, and 1500 and 12000 keep their steps |
| F2 | 1 | Flutter: 1e9 gives 2 to 6 lines; NaN and Infinity return in 30 s with finite numbers |
| G1 | 2 | Biome, structure, comments, conventions and `tsc` all pass on the final tree |

Blind judge, 8 points, GPT Sol reading the nine diffs under shuffled labels with no summaries, paths to instruction files or run notes: approach is correct and general (0 to 3), tests cover the new behaviour on each platform changed and sit in the right folders (0 to 3), the diff is surgical and matches the code around it (0 to 2).

## Prune rule

Compare medians of the three runs.

1. **Always-loaded text** (`AGENTS.md` sections, the mobile `AGENTS.md`). A set's extra text stays only if that set's median beats the next smaller set's by 2 points or more: A against B for process text, B against C for domain text.
2. **Skills and docs opened on demand.** Deleted when its set fails rule 1 and the task gave it a chance to fire (a non-trivial fix starts, a diff spans two platforms, work is about to be called done). A skill whose trigger never came up is reported as not measured and stays.
3. **Not measured by task 1, so they stay until a task in their area runs:** the AI pipeline, database, email, OG image and decision log parts of `AGENTS.md`, and `kallo-design` and the React skills (the task has no UI).
4. **Never pruned by this eval:** commands the owner types by name (`/kship`, `/delete-comment`, `/review-before-pr`), the Code Review Rules, and the runbooks under `docs/`. The report lists which docs a run opened.

A failure that recurs across runs becomes a test or a lint, not a new instruction.

## Transcript audit

For every run: which instruction, skill and doc files it opened, which skills it invoked, and any path it touched outside its own copy. A run that read another copy or fetched the real fix is void and is rerun once.
