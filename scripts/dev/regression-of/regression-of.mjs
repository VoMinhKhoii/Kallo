#!/usr/bin/env node
import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

export const WINDOW_DAYS = 14;
const DAY_MS = 86_400_000;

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
  const mergedAt = new Map(
    prs.map((pr) => [pr.number, Date.parse(pr.mergedAt)])
  );
  const window = WINDOW_DAYS * DAY_MS;
  const recent = prs.filter((pr) => now - Date.parse(pr.mergedAt) <= window);
  const fixes = recent
    .map((pr) => ({
      number: pr.number,
      regressionOf: namedRegressions(pr.body).filter((named) => {
        const brokenAt = mergedAt.get(named);
        const fixedAt = Date.parse(pr.mergedAt);
        return (
          brokenAt !== undefined &&
          brokenAt < fixedAt &&
          fixedAt - brokenAt <= window
        );
      }),
    }))
    .filter((fix) => fix.regressionOf.length > 0);
  return {
    windowDays: WINDOW_DAYS,
    merged: recent.length,
    count: fixes.length,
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
  console.log(
    JSON.stringify(countRegressions(mergedPullRequests(now), now), null, 2)
  );
}
