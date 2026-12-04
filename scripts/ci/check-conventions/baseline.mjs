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

export function compareToBaseline(findings, frozen) {
  const failures = [];
  const seen = new Set();
  for (const { rule, file, count } of findings) {
    seen.add(`${rule}\n${file}`);
    const allowed = frozen[rule]?.[file] ?? 0;
    if (count > allowed) failures.push({ rule, file, count, allowed });
  }
  const current = new Map(
    findings.map(({ rule, file, count }) => [`${rule}\n${file}`, count])
  );
  const shrunk = [];
  for (const [rule, files] of Object.entries(frozen)) {
    for (const [file, allowed] of Object.entries(files)) {
      const count = current.get(`${rule}\n${file}`) ?? 0;
      if (count < allowed) shrunk.push({ rule, file, count, allowed });
    }
  }
  return { failures, shrunk };
}

const withEntry = (rules, rule, file, count) => ({
  ...rules,
  [rule]: { ...rules[rule], [file]: count },
});

export function tightenedBaseline(findings, frozen) {
  return findings.reduce((next, { rule, file, count }) => {
    const allowed = Math.min(count, frozen[rule]?.[file] ?? 0);
    return allowed > 0 ? withEntry(next, rule, file, allowed) : next;
  }, {});
}

export function firstBaseline(findings) {
  return findings.reduce(
    (next, { rule, file, count }) => withEntry(next, rule, file, count),
    {}
  );
}
