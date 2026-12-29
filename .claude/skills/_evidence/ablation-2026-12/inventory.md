# Agent-facing text: inventory and what was done with it

Written 2026-12-05. Sizes are tracked Markdown, `CHANGELOG.md` left out. "Before" is `main` at `f3ce2d982`; "after" is this branch. The HTML and JSX previews inside `kallo-design` are not counted.

| Kind | Files before | Size before | Files after | Size after |
|---|---|---|---|---|
| Plans and specs (`docs/superpowers/`) | 35 | 1,077 KB | 7 | 119 KB |
| Skills, commands and agents | 174 | 816 KB | 26 | 210 KB |
| Runbooks and architecture (`docs/*.md`) | 21 | 472 KB | 20 | 436 KB |
| Other Markdown (READMEs, task notes, eval reports) | 29 | 106 KB | 30 | 126 KB |
| Decision records (`docs/adr/`) | 37 | 101 KB | 37 | 101 KB |
| Skill evidence records | 10 | 85 KB | 12 | 98 KB |
| Mobile runbooks (`apps/docs/`) | 7 | 84 KB | 6 | 74 KB |
| Rule files (`AGENTS.md`, root and nested) | 2 | 43 KB | 3 | 28 KB |
| Workflow prompts and templates | 4 | 7 KB | 4 | 7 KB |
| **Total** | 319 | 2,792 KB | 145 | 1,201 KB |

"Other Markdown" grew because the migration table moved from `docs/DATABASE.md` to `supabase/migrations/README.md`.

## How each kind was treated

Every claim was put in one of four classes: it restates code or another file (delete), a machine can check it (write the check, delete the prose), it is a judgment no check can hold (keep), or it is stale (fix or delete). Two report-only auditors on Opus 5.5 read the skills and the docs and verified each stale claim against the tree before reporting it; every edit below was then made and checked by hand.

| Text | Method | Outcome |
|---|---|---|
| Root and Flutter `AGENTS.md` | Claim by claim | 43 KB to 24 KB; rules moved into `bun check:conventions` and `bun check:structure` |
| `lib/ai/AGENTS.md` | Claim by claim | Written as a stage list, the rules an edit must keep and the switches; 6.7 KB to 4.2 KB; two wrong paths fixed |
| `kship` | Claim by claim | 39.7 KB to 32.3 KB: generic git steps, nine repeats of "Codex is paused", a `git stash` appendix the root file forbids and a "wait 30s" loop removed; four pasted `gh api` blocks became `pr-review.sh` |
| `thermo-nuclear-code-quality-review` | Claim by claim | 19.8 KB to 15.2 KB: limits that disagreed with the gate (8 files a folder, tests beside source, a `@/ui` alias) corrected; a list said four times kept once |
| Discipline skills (7) | Stale and contradicting lines only; validated rules left as written | Two lines that contradicted the database rules fixed; the gate list replaced by `bun gates` |
| `kallo-design` `SKILL.md` and `README.md` | Facts checked against `app/globals.css` and the tree | Token names, the surface colour, seven dead paths and class recipes the gate now fails corrected. The narrative was not rewritten |
| `kallo-design/mobile.md` (58 KB) | Read, not changed | It is a dated decision log whose callouts correct the entries below them; cutting it safely needs the owner |
| `docs/*.md` | Section by section; 10 to 60 facts sampled per large file | Stale facts fixed in 9 files; the migration table (20 KB, 89 of 211 migrations) moved out of the required pre-read; 2 dead docs deleted |
| `docs/superpowers/` | File by file: shipped or not, referenced or not | 28 shipped plans nothing points at deleted (958 KB); 7 kept (1 live spec, 4 referenced, 1 never shipped, 1 open-task list) |
| `apps/docs/mobile/` | Section by section | 4 stale facts fixed; 1 superseded audit deleted |
| `docs/adr/` | Paths only | All 131 paths the ADRs name exist; nothing changed |

## Checks added so the same drift fails next time

| Check | Catches |
|---|---|
| `doc-dead-path` (`bun check:conventions`) | A backticked repo path in a doc, skill or rule file that does not exist |
| `lib-import-ui` | `lib/` importing `components/` or `hooks/` |
| `hooks-export-non-hook` | `hooks/` exporting a function, const or class that is not a hook |
| `bun gates` | One command for CI's fast gates on the committed HEAD, so skills name it instead of a list that goes stale |
| `.claude/skills/kship/pr-review.sh` | The receipt, thread, reply and resolve calls `kship` used to paste |

## Not done, and why

- **The review prompt exists three times** (`claude-review.yml`, `kship/claude/review.md`, `kship/neon/common.md`). Loading the workflow's prompt from one file is the fix. That workflow runs from `main` on a comment, so the change cannot be tested before it merges; it needs its own PR.
- **`docs/ARCHITECTURE.md` has no row for 11 folders** (among them `lib/infra/http/`, `lib/ai/adapters/`, `components/seo/`, `hooks/landing/`). A test that requires a row per folder would hold it; writing the rows needs someone who knows each folder's concern.
- **Bigger cuts the docs audit proposed** (`docs/NOTIFICATIONS.md` phases 1 to 4 into ADRs, the rate-limit policy table against the code, the billing gate matrix as a test) are listed in the PR, not made.
- **Personal copies of `kship` and `thermo-nuclear-code-quality-review`** under `~/.claude/skills/` shadow this repo's copies in Claude Code's skill list. The structure pass now reads the repo file by path. The personal copies are the owner's to delete.
- **No second ablation.** The cuts here rest on the four classes above and on a month of real session usage, not on eval medians. An eval of the skills would cost about as much as the first one and was not run without the owner.
