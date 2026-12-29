#!/usr/bin/env bash
# When running inside a git worktree, symlink `.env.local` from the main
# checkout so worktrees inherit secrets without manual copying. No-op when run
# from the main checkout (.git is a folder) or when `.env.local` already exists.
set -e

[ -f .git ] || exit 0
common=$(git rev-parse --path-format=absolute --git-common-dir 2>/dev/null) || exit 0
src="$(dirname "$common")/.env.local"
dst="$(pwd)/.env.local"

if [ -e "$dst" ] || [ -L "$dst" ]; then
  exit 0
fi
[ -f "$src" ] || exit 0

ln -s "$src" "$dst"
echo "linked .env.local -> $src"
