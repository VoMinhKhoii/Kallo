#!/usr/bin/env bash
set -euo pipefail

usage() {
  cat >&2 <<'TEXT'
pr-review.sh receipt <pr> [sha]            Claude's and Codex's verdicts and inline findings for sha (default HEAD)
pr-review.sh threads <pr>                  unresolved review threads, one JSON object per line
pr-review.sh reply <pr> <comment-id> <body>
pr-review.sh resolve <thread-node-id>
TEXT
  exit 2
}

[ $# -ge 2 ] || usage
MODE=$1
shift
REPO=${KSHIP_REPO:-$(gh repo view --json nameWithOwner --jq .nameWithOwner)}
CLAUDE='github-actions[bot]'
CODEX='chatgpt-codex-connector[bot]'

case $MODE in
  receipt)
    PR=$1
    SHA=$(git rev-parse "${2:-HEAD}" 2>/dev/null || echo "$2")
    COMMENTS=$(gh api "repos/$REPO/issues/$PR/comments" --paginate --jq '.[] | {user: .user.login, created_at, body}')
    INLINE=$(gh api "repos/$REPO/pulls/$PR/comments" --paginate \
      --jq ".[] | select(.original_commit_id==\"$SHA\") | {user: .user.login, id, path, line, body}")

    claude=$(jq -rs --arg u "$CLAUDE" --arg sha "$SHA" '
      [.[] | select(.user==$u and (.body|contains("claude-review-receipt:v1")) and (.body|contains($sha)))]
      | last | .body // "" | split("\n") | map(select(startswith("Claude Review:"))) | first // "none for this commit"' <<<"$COMMENTS")

    codex=$(jq -rs --arg u "$CODEX" --arg sha "$SHA" --argjson n "$(jq -s --arg u "$CODEX" '[.[]|select(.user==$u)]|length' <<<"$INLINE")" '
      [.[] | select(.user==$u)] as $c
      | ([$c[] | .body | capture("codex-review-state:v1 (?<j>\\{.*\\}) -->") | .j | fromjson | .code_review] | last) as $s
      | if any($c[]; (.body|contains("find any major issues")) and (.body|contains($sha[0:10]))) then "clean"
        elif $n > 0 then "\($n) findings (inline)"
        elif $s.commit_sha == $sha and $s.status == "failed" then "failed (\(if any($c[]; .body|contains("reached your Codex usage limits")) then "out of usage" else "see the PR" end))"
        elif $s.commit_sha == $sha then "\($s.status), no verdict posted yet"
        else "none for this commit" end' <<<"$COMMENTS")

    echo "commit: $SHA"
    echo "claude: ${claude#Claude Review: }"
    echo "codex:  $codex"
    jq -c --arg a "$CLAUDE" --arg b "$CODEX" 'select(.user==$a or .user==$b)' <<<"$INLINE"
    ;;
  threads)
    PR=$1
    gh api graphql --paginate -F n="$PR" -f owner="${REPO%/*}" -f name="${REPO#*/}" -f query='
      query($owner: String!, $name: String!, $n: Int!, $endCursor: String) {
        repository(owner: $owner, name: $name) { pullRequest(number: $n) {
          reviewThreads(first: 100, after: $endCursor) {
            pageInfo { hasNextPage endCursor }
            nodes { id isResolved
              comments(first: 1) { nodes { databaseId author { login } path } } }
      } } } }' \
      --jq '.data.repository.pullRequest.reviewThreads.nodes[] | select(.isResolved | not) | {thread: .id, comment: .comments.nodes[0].databaseId, author: .comments.nodes[0].author.login, path: .comments.nodes[0].path}'
    ;;
  reply)
    [ $# -eq 3 ] || usage
    gh api "repos/$REPO/pulls/$1/comments/$2/replies" -f body="$3" --jq .html_url
    ;;
  resolve)
    gh api graphql -f id="$1" -f query='
      mutation($id: ID!) { resolveReviewThread(input: {threadId: $id}) { thread { isResolved } } }' \
      --jq .data.resolveReviewThread.thread.isResolved
    ;;
  *) usage ;;
esac
