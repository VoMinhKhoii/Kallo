#!/usr/bin/env bash
set -euo pipefail

usage() {
  cat >&2 <<'TEXT'
pr-review.sh receipt <pr> [sha]            Claude's receipt and inline findings for sha (default HEAD)
pr-review.sh threads <pr>                  unresolved review threads, one JSON object per line
pr-review.sh reply <pr> <comment-id> <body>
pr-review.sh resolve <thread-node-id>
TEXT
  exit 2
}

[ $# -ge 2 ] || usage
MODE=$1
shift
REPO=$(gh repo view --json nameWithOwner --jq .nameWithOwner)
BOT='github-actions[bot]'

case $MODE in
  receipt)
    PR=$1
    SHA=${2:-$(git rev-parse HEAD)}
    gh api "repos/$REPO/issues/$PR/comments" --paginate \
      --jq ".[] | select(.user.login==\"$BOT\" and (.body | contains(\"claude-review-receipt:v1\")) and (.body | contains(\"$SHA\"))) | {created_at, body}"
    gh api "repos/$REPO/pulls/$PR/comments" --paginate \
      --jq ".[] | select(.user.login==\"$BOT\" and .original_commit_id==\"$SHA\") | {id, path, line, body}"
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
