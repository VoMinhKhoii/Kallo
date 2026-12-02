#!/usr/bin/env node
import {
  baselineExists,
  compareToBaseline,
  readBaseline,
  tightenedBaseline,
  writeBaseline,
} from './baseline.mjs';
import { pathsAfter as pathsFrom, under } from './cli-args.mjs';
import { filesWithChangedCode } from './same-code.mjs';
import { scanComments, sourceFiles } from './scan.mjs';
import { printStats } from './stats.mjs';

const args = process.argv.slice(2);
const flag = (name) => args.includes(name);
const pathsAfter = (name) => pathsFrom(args, name);

const COMMAND = 'bun check:comments';

function list() {
  const files = sourceFiles().filter(under(pathsAfter('--list')));
  for (const [file, { comments, lostTrack }] of scanComments(files)) {
    if (lostTrack) {
      console.log(
        `${file}: UNREADABLE at line ${lostTrack.line} (${lostTrack.reason}); the list below may be wrong`
      );
    }
    for (const comment of comments) {
      const span =
        comment.endLine > comment.line
          ? `${comment.line}-${comment.endLine}`
          : `${comment.line}`;
      console.log(`${file}:${span}`);
      console.log(`  ${comment.text.split('\n').join('\n  ')}`);
    }
  }
}

function lineCounts(scanned, frozen) {
  return new Map(
    [...scanned].map(([file, { lines, lostTrack }]) => [
      file,
      lostTrack ? (frozen[file] ?? 0) : lines,
    ])
  );
}

function reportUnreadable(scanned) {
  const unreadable = [...scanned].filter(([, entry]) => entry.lostTrack);
  for (const [file, { lostTrack }] of unreadable) {
    console.error(
      `  UNREADABLE ${file}:${lostTrack.line} — ${lostTrack.reason}`
    );
  }
  if (unreadable.length > 0) {
    console.error(
      `\ncheck-comments: lost its place in ${unreadable.length} file(s), so their counts would be wrong. ` +
        'That is a gap in scripts/ci/check-comments, not in your code: add the snippet to ' +
        'scripts/ci/check-comments/__tests__/lexers.test.ts and fix the lexer.'
    );
  }
  return unreadable.length;
}

function write() {
  const scanned = scanComments();
  const frozen = readBaseline();
  const current = lineCounts(scanned, frozen);
  const unreadable = reportUnreadable(scanned);
  if (!baselineExists()) {
    if (unreadable > 0) process.exit(1);
    writeBaseline(Object.fromEntries(current));
    console.log(`Baseline created: ${current.size} file(s).`);
    return;
  }
  const acceptPaths = pathsAfter('--accept');
  const accepted = new Set(
    acceptPaths.length === 0
      ? []
      : [...current.keys()].filter(under(acceptPaths))
  );
  writeBaseline(tightenedBaseline(current, frozen, accepted));
  const { failures } = compareToBaseline(current, readBaseline());
  for (const { file, lines, allowed } of failures) {
    console.error(
      `  FAIL ${file} — ${lines} comment line(s), ${allowed} allowed`
    );
  }
  console.log(
    `Baseline tightened${accepted.size > 0 ? `, ${accepted.size} file(s) accepted as moved` : ''}.`
  );
  if (failures.length > 0 || unreadable > 0) process.exit(1);
}

function check() {
  const scanned = scanComments();
  const frozen = readBaseline();
  const current = lineCounts(scanned, frozen);
  const unreadable = reportUnreadable(scanned);
  const { failures, shrunk } = compareToBaseline(current, frozen);
  for (const { file, lines, allowed } of failures) {
    console.error(
      `  FAIL ${file} — ${lines} comment line(s), ${allowed} allowed`
    );
  }
  if (failures.length > 0) {
    console.error(
      `\ncheck-comments: ${failures.length} file(s) gained comments. Code comments are banned (AGENTS.md §5 "No code comments").\n` +
        `Say it with a name, a type or a test; a decision goes in docs/adr/. List them: ${COMMAND} --list <file>\n` +
        `A file that only moved: ${COMMAND} --write-baseline --accept <new path>`
    );
  }
  if (failures.length > 0 || unreadable > 0) process.exit(1);
  const total = [...current.values()].reduce((sum, lines) => sum + lines, 0);
  console.log(
    `check-comments: OK — ${total} legacy comment line(s) left in ${current.size} file(s).`
  );
  if (shrunk.length > 0) {
    console.log(
      `  ${shrunk.length} file(s) shed comments — run \`${COMMAND} --write-baseline\` to lock that in.`
    );
  }
}

function sameCode() {
  const ref = pathsAfter('--same-code')[0] ?? 'origin/main';
  const { base, changed, report } = filesWithChangedCode(ref);
  for (const { file, reason } of report)
    console.error(`  ${reason.toUpperCase()} ${file}`);
  if (report.length > 0) {
    console.error(
      `\ncheck-comments: ${report.length} of ${changed} changed file(s) differ from ${base.slice(0, 9)} in more than comments and layout. Read those diffs by eye.`
    );
    process.exit(1);
  }
  console.log(
    `check-comments: ${changed} changed file(s) hold the same code as ${base.slice(0, 9)}; only comments and layout moved.`
  );
}

if (flag('--list')) list();
else if (flag('--same-code')) sameCode();
else if (flag('--stats')) {
  const scanned = scanComments();
  reportUnreadable(scanned);
  printStats(
    new Map([...scanned].filter(([, entry]) => entry.lostTrack === null))
  );
} else if (flag('--write-baseline')) write();
else check();
