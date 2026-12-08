#!/usr/bin/env bash
set -u

if [ $# -lt 4 ]; then
  cat >&2 <<'TEXT'
astra-review.sh <checkout> <sha> <out-file> <prompt-file>...

One read-only Codex review of a pinned commit, always on gpt-6.2-astra. The prompt files
are joined in order. Codex reads a throwaway worktree of <sha> in its own read-only
sandbox, without your config, MCP servers or the checkout's AGENTS.md. The review lands in
<out-file>, the run log in <out-file>.log. Prints ok, FAILED, QUOTA or MISSING; exits 0 only on ok.
TEXT
  exit 2
fi

CK=$1 SHA=$2 OUT=$3
shift 3
CODEX=$(command -v codex || echo "$HOME/.local/bin/codex")
[ -x "$CODEX" ] || { echo "MISSING codex CLI (switch reviewer, don't retry)"; exit 1; }
for f in "$@"; do [ -f "$f" ] || { echo "missing prompt file: $f" >&2; exit 2; }; done

mkdir -p "$(dirname "$OUT")"
OUT=$(cd "$(dirname "$OUT")" && pwd)/$(basename "$OUT")
rm -f "$OUT"
WT=$(mktemp -d "$(dirname "$OUT")/wt.XXXXXX") && rmdir "$WT"
trap 'git -C "$CK" worktree remove --force "$WT" 2>/dev/null' EXIT
trap 'exit 130' INT
trap 'exit 143' TERM
git -C "$CK" worktree add -q --detach "$WT" "$SHA" || exit 1

cat "$@" | "$CODEX" exec -m gpt-6.2-astra -C "$WT" -s read-only --ephemeral \
  --ignore-user-config --strict-config \
  -c 'model_reasoning_effort="high"' -c 'approval_policy="never"' \
  -c 'web_search="disabled"' -c 'project_doc_max_bytes=0' \
  -o "$OUT" - > "$OUT.log" 2>&1
rc=$?

if [ "$rc" = 0 ] && [ -s "$OUT" ]; then
  echo "ok      $OUT"
  exit 0
fi
if tail -n 20 "$OUT.log" | grep -qiE "usage limit|rate limit|quota"; then
  echo "QUOTA   $OUT (Codex is out of usage: switch reviewer, don't retry)"
else
  echo "FAILED  $OUT (exit $rc, see $OUT.log)"
fi
exit 1
