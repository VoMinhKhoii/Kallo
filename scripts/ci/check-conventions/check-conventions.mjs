#!/usr/bin/env node
import {
  compareToBaseline,
  readBaseline,
  rulesAlreadyFrozen,
  tightenedBaseline,
  writeBaseline,
} from './baseline.mjs';
import { BASELINE_FILE } from './config.mjs';
import { deadPaths } from './doc-paths.mjs';
import { countFor, RULES } from './rules.mjs';
import { read, findings as scan } from './scan.mjs';

const COMMAND = 'bun check:conventions';
const args = process.argv.slice(2);

function acceptedRules() {
  const accepted = new Set();
  args.forEach((arg, index) => {
    if (arg === '--accept-rule') accepted.add(args[index + 1]);
  });
  const unknown = [...accepted].filter(
    (id) => !RULES.some((rule) => rule.id === id)
  );
  if (unknown.length > 0) {
    console.error(
      `check-conventions: no rule named ${unknown.join(', ')}. Rules: ${RULES.map((rule) => rule.id).join(', ')}`
    );
    process.exit(2);
  }
  const frozen = rulesAlreadyFrozen(accepted, readBaseline());
  if (frozen.length > 0) {
    console.error(
      `check-conventions: ${frozen.join(', ')} already has baseline entries, so --accept-rule cannot raise them. Fix the code.`
    );
    process.exit(2);
  }
  return accepted;
}

const fixFor = (id) => RULES.find((rule) => rule.id === id).fix;

function printFailures(failures) {
  for (const { rule, file, count, allowed } of failures) {
    console.error(
      `  FAIL ${file} — ${rule}: ${count} found, ${allowed} allowed. ${fixFor(rule)}`
    );
  }
  if (failures.length > 0) {
    console.error(
      `\ncheck-conventions: ${failures.length} new violation(s). The baseline only shrinks: fix the code, do not edit ${BASELINE_FILE}.\n` +
        `Only for a rule added in this change, with no baseline entries yet: ${COMMAND} --write-baseline --accept-rule <rule id>`
    );
  }
}

const found = scan(RULES, countFor);

if (args.includes('--dead-paths')) {
  for (const { rule, file } of found) {
    if (rule !== 'doc-dead-path') continue;
    for (const dead of deadPaths(read(file), file))
      console.log(`${file}: ${dead}`);
  }
  process.exit(0);
}

if (args.includes('--write-baseline')) {
  const next = tightenedBaseline(found, readBaseline(), acceptedRules());
  writeBaseline(next);
  const entries = Object.values(next).reduce(
    (sum, files) => sum + Object.keys(files).length,
    0
  );
  console.log(
    `${BASELINE_FILE} written: ${entries} frozen entr${entries === 1 ? 'y' : 'ies'}.`
  );
}

const { failures, shrunk } = compareToBaseline(found, readBaseline());
printFailures(failures);
if (failures.length > 0) process.exit(1);

const frozenCount = found.reduce((sum, { count }) => sum + count, 0);
console.log(
  `check-conventions: OK — ${frozenCount} frozen legacy violation(s) across ${found.length} entr${found.length === 1 ? 'y' : 'ies'}.`
);
if (shrunk.length > 0) {
  console.log(
    `  ${shrunk.length} baseline entr${shrunk.length === 1 ? 'y' : 'ies'} shrank: run ${COMMAND} --write-baseline to lock it in.`
  );
}
