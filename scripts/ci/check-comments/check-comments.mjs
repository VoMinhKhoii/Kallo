#!/usr/bin/env node
import {
  compareToBaseline,
  lineCounts,
  readBaseline,
  tightenedBaseline,
  writeBaseline,
} from './baseline.mjs';
import { parseArgs, under } from './cli-args.mjs';
import { filesWithChangedCode } from './same-code.mjs';
import { scanComments, sourceFiles } from './scan.mjs';
import { printStats } from './stats.mjs';

const COMMAND = 'bun check:comments';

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
        'the tests in scripts/ci/check-comments/lex/__tests__/ and fix the lexer.'
    );
  }
  return unreadable.length;
}

function printFailures(failures) {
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
}

function ratchetState() {
  const scanned = scanComments();
  const frozen = readBaseline();
  return {
    scanned,
    frozen,
    current: lineCounts(scanned, frozen),
    unreadable: reportUnreadable(scanned),
  };
}

const MODES = {
  check() {
    const { current, frozen, unreadable } = ratchetState();
    const { failures, shrunk } = compareToBaseline(current, frozen);
    printFailures(failures);
    if (failures.length > 0 || unreadable > 0) process.exit(1);
    const total = [...current.values()].reduce((sum, n) => sum + n, 0);
    console.log(
      `check-comments: OK — ${total} legacy comment line(s) left in ${current.size} file(s).`
    );
    if (shrunk.length > 0) {
      console.log(
        `  ${shrunk.length} file(s) shed comments — run \`${COMMAND} --write-baseline\` to lock that in.`
      );
    }
  },

  write({ accept }) {
    const { current, frozen, unreadable } = ratchetState();
    const accepted = new Set(
      accept.length === 0 ? [] : [...current.keys()].filter(under(accept))
    );
    const written = writeBaseline(tightenedBaseline(current, frozen, accepted));
    const { failures } = compareToBaseline(current, written);
    printFailures(failures);
    console.log(
      `Baseline tightened${accepted.size > 0 ? `, ${accepted.size} file(s) accepted` : ''}.`
    );
    if (failures.length > 0 || unreadable > 0) process.exit(1);
  },

  list({ paths }) {
    const files = sourceFiles().filter(under(paths));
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
  },

  stats() {
    const scanned = scanComments();
    reportUnreadable(scanned);
    printStats(
      new Map([...scanned].filter(([, entry]) => entry.lostTrack === null))
    );
  },

  'same-code'({ ref }) {
    const { base, changed, report } = filesWithChangedCode(ref);
    for (const { file, reason } of report) {
      console.error(`  ${reason.toUpperCase()} ${file}`);
    }
    if (report.length > 0) {
      console.error(
        `\ncheck-comments: ${report.length} of ${changed} changed file(s) differ from ${base.slice(0, 9)} in more than comments and layout. Read those diffs by eye.`
      );
      process.exit(1);
    }
    console.log(
      `check-comments: ${changed} changed file(s) hold the same code as ${base.slice(0, 9)}; only comments and layout moved.`
    );
  },
};

const options = parseArgs(process.argv.slice(2));
if (options.error) {
  console.error(`check-comments: ${options.error}`);
  process.exit(2);
}
MODES[options.mode](options);
