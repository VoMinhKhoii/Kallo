#!/usr/bin/env node
import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

const SCREEN = [
  /^(?:app|components)\/.*\.(?:tsx|css)$/,
  /^(?:messages|apps\/mobile-flutter\/assets\/l10n)\/.*\.json$/,
  /^apps\/mobile-flutter\/(?:ios\/TodayWidget|android\/.*\/todaywidget)\/.*\.(?:swift|kt)$/,
  /^apps\/mobile-flutter\/lib\/(?:shell|theme|shared\/widgets|features\/[^/]+\/(?:screens|widgets))\/.*\.dart$/,
];
const PUBLISHED =
  /\/blob\/[0-9a-f]{40}\/[^\s)"]+\/([0-9a-f]{7})\/[^\s)"/]+\.(?:png|jpe?g|gif|webp)/gi;
const EXPLAINED = /^\W*No screenshots: \S/m;

export function screenFiles(files) {
  return files.filter(
    (file) =>
      !file.includes('/__tests__/') && SCREEN.some((rule) => rule.test(file))
  );
}

export function imageCommits(body) {
  return [...new Set([...body.matchAll(PUBLISHED)].map((match) => match[1]))];
}

export function warningFor({ screens, body, showsLastChange }) {
  if (screens.length === 0 || EXPLAINED.test(body)) return null;
  const commits = imageCommits(body);
  if (commits.length === 0) {
    return `${screens.length} screen file(s) changed and the PR body has no screenshot.`;
  }
  if (!commits.some(showsLastChange)) {
    return `Every screenshot (${commits.join(', ')}) is older than the last change to a screen.`;
  }
  return null;
}

function run(command, ...args) {
  return execFileSync(command, args, {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  }).trim();
}

function main() {
  const pr = JSON.parse(
    run(
      'gh',
      'pr',
      'view',
      ...process.argv.slice(2, 3),
      '--json',
      'body,headRefOid,baseRefName'
    )
  );
  const base = run(
    'git',
    'merge-base',
    `origin/${pr.baseRefName}`,
    pr.headRefOid
  );
  const range = `${base}..${pr.headRefOid}`;
  const screens = screenFiles(
    run('git', 'diff', '--name-only', range).split('\n')
  );
  const touched = screenFiles(
    run('git', 'log', '--name-only', '--format=', range).split('\n')
  );
  const lastChange =
    screens.length > 0 &&
    run('git', 'log', '-1', '--format=%H', range, '--', ...touched);
  const showsLastChange = (commit) => {
    try {
      run('git', 'merge-base', '--is-ancestor', lastChange, commit);
      return true;
    } catch {
      return false;
    }
  };
  const warning = warningFor({ screens, body: pr.body, showsLastChange });
  console.log(
    warning
      ? `WARNING: ${warning} Capture it again, or add a line "No screenshots: <reason>".`
      : 'Screenshots: ok'
  );
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  main();
}
