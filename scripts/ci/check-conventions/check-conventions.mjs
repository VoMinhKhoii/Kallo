#!/usr/bin/env node
import { existsSync } from 'node:fs';
import path from 'node:path';
import {
  compareToBaseline,
  firstBaseline,
  readBaseline,
  tightenedBaseline,
  writeBaseline,
} from './baseline.mjs';
import { BASELINE_FILE, FIXES, LINE_RULES, REPO_ROOT } from './config.mjs';
import { repoRuleFindings } from './repo-rules.mjs';
import { lineRuleFindings } from './scan.mjs';

const COMMAND = 'bun check:conventions';

const fixFor = (rule) =>
  LINE_RULES.find((candidate) => candidate.id === rule)?.fix ?? FIXES[rule];

const findings = [...lineRuleFindings(), ...repoRuleFindings()];
const frozen = readBaseline();

if (process.argv.includes('--write-baseline')) {
  const hasBaseline = existsSync(path.join(REPO_ROOT, BASELINE_FILE));
  const next = hasBaseline
    ? tightenedBaseline(findings, frozen)
    : firstBaseline(findings);
  writeBaseline(next);
  const entries = Object.values(next).reduce(
    (sum, files) => sum + Object.keys(files).length,
    0
  );
  console.log(
    `${BASELINE_FILE} written: ${entries} frozen entr${entries === 1 ? 'y' : 'ies'}.`
  );
  process.exit(0);
}

const { failures, shrunk } = compareToBaseline(findings, frozen);

for (const { rule, file, count, allowed } of failures) {
  console.error(
    `  FAIL ${file} — ${rule}: ${count} found, ${allowed} allowed. ${fixFor(rule)}`
  );
}
if (failures.length > 0) {
  console.error(
    `\ncheck-conventions: ${failures.length} new violation(s). The baseline only shrinks: fix the code, do not edit ${BASELINE_FILE}.`
  );
  process.exit(1);
}

const frozenCount = findings.reduce((sum, { count }) => sum + count, 0);
console.log(
  `check-conventions: OK — ${frozenCount} frozen legacy violation(s) across ${findings.length} entr${findings.length === 1 ? 'y' : 'ies'}.`
);
if (shrunk.length > 0) {
  console.log(
    `  ${shrunk.length} baseline entr${shrunk.length === 1 ? 'y' : 'ies'} shrank: run ${COMMAND} --write-baseline to lock it in.`
  );
}
