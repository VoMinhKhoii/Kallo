import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { BASELINE_FILE, REPO_ROOT } from './config.mjs';

const BASELINE_PATH = path.join(REPO_ROOT, BASELINE_FILE);

const NOTE =
  'Ratchet baseline for scripts/ci/check-conventions: violations each legacy ' +
  'file may still hold, per rule. Entries only shrink and new files hold none. ' +
  'After fixing some, run `bun check:conventions --write-baseline`. Never add ' +
  'an entry by hand.';

const byCodePoint = ([a], [b]) => (a < b ? -1 : a > b ? 1 : 0);

export function readBaseline() {
  if (!existsSync(BASELINE_PATH)) return {};
  return JSON.parse(readFileSync(BASELINE_PATH, 'utf8')).rules ?? {};
}

export function writeBaseline(rules) {
  const sorted = Object.fromEntries(
    Object.entries(rules)
      .sort(byCodePoint)
      .map(([rule, files]) => [
        rule,
        Object.fromEntries(Object.entries(files).sort(byCodePoint)),
      ])
  );
  writeFileSync(
    BASELINE_PATH,
    `${JSON.stringify({ note: NOTE, rules: sorted }, null, 2)}\n`
  );
}

const key = (rule, file) => `${rule}\n${file}`;

export function compareToBaseline(findings, frozen) {
  const failures = [];
  for (const { rule, file, count, items } of findings) {
    const allowed = frozen[rule]?.[file] ?? 0;
    if (count > allowed) failures.push({ rule, file, count, allowed, items });
  }
  const current = new Map(
    findings.map(({ rule, file, count }) => [key(rule, file), count])
  );
  const shrunk = [];
  for (const [rule, files] of Object.entries(frozen)) {
    for (const [file, allowed] of Object.entries(files)) {
      const count = current.get(key(rule, file)) ?? 0;
      if (count < allowed) shrunk.push({ rule, file, count, allowed });
    }
  }
  return { failures, shrunk };
}

export const rulesAlreadyFrozen = (acceptedRules, frozen) =>
  [...acceptedRules].filter(
    (rule) => Object.keys(frozen[rule] ?? {}).length > 0
  );

export function tightenedBaseline(findings, frozen, acceptedRules) {
  const next = {};
  for (const { rule, file, count } of findings) {
    const allowed = acceptedRules.has(rule)
      ? count
      : Math.min(count, frozen[rule]?.[file] ?? 0);
    if (allowed === 0) continue;
    next[rule] = next[rule] ?? {};
    next[rule][file] = allowed;
  }
  return next;
}
