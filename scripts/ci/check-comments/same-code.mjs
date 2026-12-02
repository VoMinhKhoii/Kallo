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
  });

export function codeShape(file, text) {
  let code = '';
  let at = 0;
  for (const { start, end } of commentsInText(file, text)) {
    code += text.slice(at, start);
    at = end;
  }
  code += text.slice(at);
  let shape = code.replace(/\s+/g, '').replace(/[,;]+([)\]}])/g, '$1');
  let previous;
  do {
    previous = shape;
    shape = shape.replaceAll('{}', '');
  } while (shape !== previous);
  return shape;
}

export function filesWithChangedCode(ref) {
  const base = git('merge-base', ref, 'HEAD').trim();
  const changed = git('diff', '--name-only', base, '--')
    .split('\n')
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
