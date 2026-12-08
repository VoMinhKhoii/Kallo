#!/usr/bin/env bash
set -euo pipefail

if [ $# -lt 2 ]; then
  cat >&2 <<'TEXT'
scope.sh <base> <frozen-sha> [head]

How much review has grown the change. <frozen-sha> is the commit the first review round
saw. Counts changed lines and files against <base>, leaving out tests, snapshots and
lockfiles. Reads commits, so commit the fixes first. Exits 3 (OVER) when review added a product file, or more than 25% and 40 lines.
TEXT
  exit 2
fi

BASE=$1 FROZEN=$2 HEAD_SHA=${3:-HEAD}
export SKIP='(^|/)(__tests__|__snapshots__|__fixtures__|tests?|e2e|integration_test)/|[._-](test|spec)\.[a-z]+$|(Test|Tests)\.(java|kt|swift)$|\.(snap|lock|lockb)$|(^|/)(package-lock\.json|pnpm-lock\.yaml|Package\.resolved)$'

stat() {
  git diff --numstat --no-renames "$(git merge-base "$BASE" "$1")" "$1" \
    | awk -F'\t' '$3 !~ ENVIRON["SKIP"] { print $1 + $2 "\t" $3 }'
}
total() { awk -F'\t' '{ n += $1 } END { print n + 0 }'; }

THEN=$(stat "$FROZEN")
NOW=$(stat "$HEAD_SHA")
A=$(printf '%s\n' "$THEN" | total)
B=$(printf '%s\n' "$NOW" | total)
NEW=$(comm -13 <(printf '%s\n' "$THEN" | cut -f2 | sort) <(printf '%s\n' "$NOW" | cut -f2 | sort))

echo "product lines changed: $A when review started, $B now ($((B - A)))"
OVER=0
if [ -n "$NEW" ]; then
  echo "product files review added:"
  printf '%s\n' "$NEW" | sed 's/^/  /'
  OVER=1
fi
[ $((B - A)) -gt 40 ] && [ $(((B - A) * 4)) -gt "$A" ] && OVER=1
[ "$OVER" = 0 ] && { echo "ok"; exit 0; }
echo "OVER: cut it back, or name the finding behind each addition under Scope in the PR body"
exit 3
