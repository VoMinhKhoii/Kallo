#!/usr/bin/env node
import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

export const WINDOW_DAYS = 14;
export const MIN_JUDGED = 10;
const DAY_MS = 86_400_000;

const ANSWERS = [
  ['fixed', /^fixed\b/i],
  ['notChanging', /^not changing\b/i],
  ['preExisting', /^pre-existing\b/i],
  ['evalCase', /^eval case\b/i],
];
const KINDS = [...ANSWERS.map(([kind]) => kind), 'other', 'unanswered'];

const QUERY = `query ($owner: String!, $name: String!, $cursor: String) {
  repository(owner: $owner, name: $name) {
    pullRequests(first: 25, after: $cursor, orderBy: { field: UPDATED_AT, direction: DESC }) {
      pageInfo { hasNextPage endCursor }
      nodes {
        number
        updatedAt
        reviewThreads(first: 100) {
          nodes {
            comments(first: 20) {
              nodes { createdAt body author { __typename login } }
            }
          }
        }
      }
    }
  }
}`;

export function answerKind(body) {
  const text = (body ?? '').trim();
  return ANSWERS.find(([, start]) => start.test(text))?.[0] ?? 'other';
}

export function countAnswers(pullRequests, now) {
  const since = now - WINDOW_DAYS * DAY_MS;
  const byReviewer = new Map();
  for (const pullRequest of pullRequests) {
    for (const thread of pullRequest.reviewThreads.nodes) {
      const [first, ...rest] = thread.comments.nodes;
      if (first?.author?.__typename !== 'Bot') continue;
      if (Date.parse(first.createdAt) < since) continue;
      const reviewer = first.author.login;
      const answer = rest.find((comment) => comment.author?.login !== reviewer);
      const kind = answer ? answerKind(answer.body) : 'unanswered';
      const counts = byReviewer.get(reviewer) ?? {
        reviewer,
        threads: 0,
        ...Object.fromEntries(KINDS.map((kind) => [kind, 0])),
        notChangingIn: [],
      };
      counts.threads += 1;
      counts[kind] += 1;
      if (
        kind === 'notChanging' &&
        !counts.notChangingIn.includes(pullRequest.number)
      ) {
        counts.notChangingIn.push(pullRequest.number);
      }
      byReviewer.set(reviewer, counts);
    }
  }
  const reviewers = [...byReviewer.values()]
    .map((counts) => ({
      ...counts,
      overLimit:
        counts.fixed + counts.notChanging >= MIN_JUDGED &&
        counts.notChanging > counts.fixed,
    }))
    .sort((a, b) => b.threads - a.threads);
  return {
    windowDays: WINDOW_DAYS,
    reviewers,
    overLimit: reviewers.some((counts) => counts.overLimit),
  };
}

export function pullRequestsSince(fetchPage, since) {
  const found = [];
  let cursor;
  do {
    const page = fetchPage(cursor);
    found.push(...page.nodes);
    const oldest = page.nodes.at(-1);
    cursor =
      page.pageInfo.hasNextPage &&
      oldest &&
      Date.parse(oldest.updatedAt) >= since
        ? page.pageInfo.endCursor
        : undefined;
  } while (cursor);
  return found;
}

function fetchPage(cursor) {
  const args = [
    'api',
    'graphql',
    '-F',
    'owner={owner}',
    '-F',
    'name={repo}',
    '-f',
    `query=${QUERY}`,
  ];
  if (cursor) args.push('-f', `cursor=${cursor}`);
  return JSON.parse(
    execFileSync('gh', args, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 })
  ).data.repository.pullRequests;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const now = Date.now();
  const result = countAnswers(
    pullRequestsSince(fetchPage, now - WINDOW_DAYS * DAY_MS),
    now
  );
  console.log(JSON.stringify(result, null, 2));
  for (const counts of result.reviewers.filter((each) => each.overLimit)) {
    console.error(
      `${counts.reviewer}: ${counts.notChanging} threads answered "Not changing" and ${counts.fixed} answered "Fixed" in the last ${WINDOW_DAYS} days. See "Answers to reviewers" in docs/REVIEW_TIERS.md.`
    );
    process.exitCode = 1;
  }
}
