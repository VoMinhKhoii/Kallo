# AGENTS.md

Kallo turns a meal typed in plain words into calories, macros and micronutrients. This repo holds the Next.js web app and API, the Flutter app (`apps/mobile-flutter`) and the AI meal pipeline (`lib/ai`). It deploys to Google Cloud Run.

These rules take precedence over an agent's defaults. The file holds only what the code, the gates and the docs do not show, so read the source for an area before you change it:

| Before you touch | Read |
|---|---|
| `apps/mobile-flutter/` | its `AGENTS.md`; the web rules below do not apply there |
| `lib/ai/` | `lib/ai/AGENTS.md` |
| the database or a migration | `docs/DATABASE.md` |
| food data | `docs/DATA.md` |
| anything that sends email | `docs/EMAIL.md` |
| rate limits or a paid AI call | `docs/RATE_LIMITING.md` |
| pages, caching, or where a file belongs | `docs/ARCHITECTURE.md` |
| the team's task board (`ttr`) | `docs/TASK_BOARD.md` |

## 1. Hard prohibitions

- Do not run `bun dev`, `bun run build` or `bun start` unless the user asks. `bun dev` is fine while you test in a browser or capture `/kship` evidence.
- Migrations reach a remote database only through `bun dbr:push`, to dev. Production gets them through the deploy. After a failed push, follow the repair step in `docs/DATABASE.md`.
- The repo is public. Commit no keys and no real person's data, and refer to a secret only by its variable name, in chat too.
- Never hand-edit dependencies in `package.json` (`bun add <package>`) or `components/ui/` (`bunx shadcn@latest add <component>`).
- No data fetching in `useEffect`: TanStack Query on the client, Server Actions on the server.
- No emoji. Use `lucide-react` for outlines and `@kallo/icons` for [filled Lucide icons](docs/FILLED_ICONS.md). Illustrations come only through `components/shared/surface-state/`.
- The checkout and the stash are shared with other sessions. Stage explicit paths, and never use `git add -A`, `git stash`, `git reset --hard`, `git clean` or `--no-verify`. `.claude/settings.json` blocks most of these; when a command is blocked, do not try another spelling. To discard work, commit what you keep and use `git reset --keep`, or delete files by path.

## 2. Workflow

- **Skills:** `feature-workflow` first for any non-trivial change, and `kallo-design` for any UI work.
- **Checks:** while you build, run the tests for what you changed. At the end run `bun gates` and `bun run test` once. A pass on the current `HEAD` with a clean tree stands until the code changes, and a push through the active pre-push gate is the gates run. New features and fixes come with unit tests.
- **Pull requests:** follow `/kship` (`.claude/skills/kship/SKILL.md`). Agents other than Claude Code push with `KALLO_AGENT=1`, which turns the pre-push gate on.
- **Commits** drive release-please: `feat:` is a minor bump, a `!` or a `BREAKING CHANGE:` footer a major one (rare; downgrade when unsure), everything else a patch. It owns `CHANGELOG.md` and the version.
- **Branches:** `<type>/<short-kebab-slug>`, at most 40 characters.
- **Parity:** a user-facing string or behaviour added on web also lands on Flutter and in both `messages/` locales, and the other way round, unless the owner names one platform.
- **Docs:** update the doc that describes what you changed in the same change.
- **Libraries:** read the installed version in `node_modules/<package>` before you design around what it does.
- **This file:** add a line only for a mistake most sessions would repeat and no gate can catch.

## 3. Commands

`bun run test` · `bun run test:e2e` · `bun gates` · `bun fmt` · `bun lint` · `bun check` (types) · `bun --env-file=.env.local <script>`, because Bun does not load that file for scripts. The rest are in `package.json`.

## 5. Conventions

### File & Folder Organization

- **The folder is the module.** It owns one concern, has one public entry file named after it, and nothing outside imports the rest.
- **When a size or folder gate fails, name the missing concern and split there.** A "part2" or "helpers" file only hides the problem.
- **Feature first:** `components/<feature>/`, `lib/<feature>/`, `hooks/<feature>/`, `lib/actions/<feature>/`. A helper moves to a shared folder when a second feature needs it.

### Data and errors

- Validate every external input with Zod.
- Errors show a `sonner` toast and log with `console.error`. Confirmations go through `components/shared/confirm-dialog/`.

### No code comments

Write none, in any language ([ADR 0001](docs/adr/0001-no-code-comments.md)). A decision a later editor would undo goes in an ADR in `docs/adr/`, and a shortcut gets a GitHub issue.

## 7. Database

- Drizzle owns tables, columns, keys and indexes. RLS, policies, functions and triggers are hand-written SQL. Never rename a pushed migration.
- Vietnamese diacritics carry meaning (bò is beef, bơ is butter), so never strip them from both the query and the data.

## 8. Gotchas

- **OG images** render through Satori, not a browser: an element with two or more children needs `display: 'flex'`, and colors are literal hex from `lib/seo/og/palette.ts`.
- **Visited pages stay mounted.** Clear a sent, saved or error state with `useResetOnReveal` (`hooks/ui/`).
- **Prerender mistakes** show up only in `next build`, which CI runs. Tests and `tsc` miss them.
- **Shell:** a foreground `sleep` is blocked, so wait with your harness's PR watch, or in the background. Quote globs and use absolute paths. Send test output to a file once and grep it. Run one heavy job at a time (full suite, `next build`, simulator build): on a Mac, start it as `lockf -k /tmp/kallo-heavy.lockf <command>`, which waits for other sessions' heavy jobs.
- **Screenshots** fill the context faster than anything else. Capture the element at 1280px or less, and shrink it before reading (`sips -Z 1000 in.png --out out.png`).

## Code Review Rules

`docs/REVIEW_RULES.md`, read from the base branch.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
