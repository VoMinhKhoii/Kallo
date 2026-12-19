#!/usr/bin/env node
import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

export const WINDOW_DAYS = 14;
export const BASELINE = { count: 7, merged: 67 };
const DAY_MS = 86_400_000;

export function limitFor(merged) {
  const rate = BASELINE.count / BASELINE.merged;
  const chanceSwing = Math.sqrt(merged * rate * (1 - rate));
  return Math.floor(merged * rate + 2 * chanceSwing);
}

export function namedRegressions(body) {
  const lines = (body ?? '').replace(/<!--[\s\S]*?-->/g, '').split('\n');
  const start = lines.findIndex((line) => /^## Regression of\b/.test(line));
  if (start === -1) return [];
  const rest = lines.slice(start + 1);
  const end = rest.findIndex((line) => line.startsWith('## '));
  const section = rest
    .slice(0, end === -1 ? rest.length : end)
    .join(' ')
    .trim();
  if (/^none\b/i.test(section)) return [];
  return [...section.matchAll(/#(\d+)/g)].map((match) => Number(match[1]));
}

export function countRegressions(prs, now) {
  const window = WINDOW_DAYS * DAY_MS;
  const merged = prs.map((pr) => ({ ...pr, at: Date.parse(pr.mergedAt) }));
  const mergedAt = new Map(merged.map((pr) => [pr.number, pr.at]));
  const recent = merged.filter((pr) => now - pr.at <= window);
  const fixes = recent
    .map((pr) => ({
      number: pr.number,
      regressionOf: namedRegressions(pr.body).filter((named) => {
        const brokenAt = mergedAt.get(named);
        return (
          brokenAt !== undefined &&
          brokenAt < pr.at &&
          pr.at - brokenAt <= window
        );
      }),
    }))
    .filter((fix) => fix.regressionOf.length > 0);
  const limit = limitFor(recent.length);
  return {
    windowDays: WINDOW_DAYS,
    merged: recent.length,
    count: fixes.length,
    limit,
    overLimit: fixes.length > limit,
    fixes,
  };
}

function mergedPullRequests(now) {
  const since = new Date(now - 2 * WINDOW_DAYS * DAY_MS)
    .toISOString()
    .slice(0, 10);
  return JSON.parse(
    execFileSync(
      'gh',
      [
        'pr',
        'list',
        '--state',
        'merged',
        '--limit',
        '500',
        '--search',
        `merged:>=${since}`,
        '--json',
        'number,mergedAt,body',
      ],
      { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 }
    )
  );
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const now = Date.now();
  const result = countRegressions(mergedPullRequests(now), now);
  console.log(JSON.stringify(result, null, 2));
  if (result.overLimit) {
    console.error(
      `${result.count} fix PRs repaired a PR merged in the ${WINDOW_DAYS} days before them; the limit for ${result.merged} merged PRs is ${result.limit}. See "Regression of #" in docs/REVIEW_TIERS.md.`
    );
    process.exitCode = 1;
  }
}
