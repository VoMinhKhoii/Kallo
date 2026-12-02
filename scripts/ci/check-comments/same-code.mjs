import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { isExempt, lexerFor, REPO_ROOT } from './config.mjs';
import { commentsInText } from './scan.mjs';

const git = (...args) =>
  execFileSync('git', args, {
    cwd: REPO_ROOT,
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
    stdio: ['ignore', 'pipe', 'ignore'],
  });

function removedRanges(file, text) {
  const ranges = commentsInText(file, text).map(
    ({ start, end, container }) => container ?? { start, end }
  );
  return ranges.filter(
    (range, index) => index === 0 || range.start >= ranges[index - 1].end
  );
}

export function codeShape(file, text) {
  let code = '';
  let at = 0;
  for (const { start, end } of removedRanges(file, text)) {
    code += text.slice(at, start);
    at = end;
  }
  code += text.slice(at);
  return code
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/ (?=[^\w$])|(?<=[^\w$]) /g, '')
    .replace(/[,;]+(?=[)\]}])/g, '');
}

export function filesWithChangedCode(ref) {
  const base = git('merge-base', ref, 'HEAD').trim();
  const changed = git('diff', '--name-only', '-z', base, '--')
    .split('\0')
    .filter(
      (file) => file !== '' && lexerFor(file) !== null && !isExempt(file)
    );
  const report = [];
  for (const file of changed) {
    const absolute = path.join(REPO_ROOT, file);
    if (!existsSync(absolute)) {
      report.push({ file, reason: 'deleted' });
      continue;
    }
    let before;
    try {
      before = git('show', `${base}:${file}`);
    } catch {
      report.push({ file, reason: 'added' });
      continue;
    }
    const after = readFileSync(absolute, 'utf8');
    if (codeShape(file, before) !== codeShape(file, after)) {
      report.push({ file, reason: 'code changed' });
    }
  }
  return { base, changed: changed.length, report };
}
