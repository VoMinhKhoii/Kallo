import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { BASELINE_FILE, REPO_ROOT } from './config.mjs';

const BASELINE_PATH = path.join(REPO_ROOT, BASELINE_FILE);

const NOTE =
  'Ratchet baseline for scripts/ci/check-comments: comment lines each legacy ' +
  'file may still hold. Entries only shrink. New files hold none. Shrink it ' +
  'with `bun check:comments --write-baseline` after deleting comments ' +
  '(.claude/skills/delete-comment/SKILL.md).';

export function readBaseline() {
  if (!existsSync(BASELINE_PATH)) return {};
  return JSON.parse(readFileSync(BASELINE_PATH, 'utf8')).files ?? {};
}

export function writeBaseline(files) {
  const sorted = Object.fromEntries(
    Object.entries(files).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
  );
  writeFileSync(
    BASELINE_PATH,
    `${JSON.stringify({ note: NOTE, files: sorted }, null, 2)}\n`
  );
  return sorted;
}

export function lineCounts(scanned, frozen) {
  return new Map(
    [...scanned].map(([file, { lines, lostTrack }]) => [
      file,
      lostTrack ? (frozen[file] ?? 0) : lines,
    ])
  );
}

export function compareToBaseline(current, frozen) {
  const failures = [];
  const shrunk = [];
  for (const [file, lines] of current) {
    const allowed = frozen[file] ?? 0;
    if (lines > allowed) failures.push({ file, lines, allowed });
  }
  for (const [file, allowed] of Object.entries(frozen)) {
    const lines = current.get(file) ?? 0;
    if (lines < allowed) shrunk.push({ file, lines, allowed });
  }
  return { failures, shrunk };
}

export function tightenedBaseline(current, frozen, acceptedFiles) {
  const next = {};
  for (const [file, lines] of current) {
    const allowed = acceptedFiles.has(file)
      ? lines
      : Math.min(lines, frozen[file] ?? 0);
    if (allowed > 0) next[file] = allowed;
  }
  return next;
}
