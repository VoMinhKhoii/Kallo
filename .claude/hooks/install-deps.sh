#!/bin/bash
# SessionStart hook: a fresh worktree has no node_modules, so tests, gates and the
# bundled Next.js docs AGENTS.md points at are all missing until an install.
echo '{"async": true, "asyncTimeout": 120000}'

cd "${CLAUDE_PROJECT_DIR:-.}" || exit 0
[ -e node_modules ] && exit 0
PATH="$PATH:/opt/homebrew/bin:/usr/local/bin:$HOME/.bun/bin" bun install --frozen-lockfile >/dev/null 2>&1
exit 0
