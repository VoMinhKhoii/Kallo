import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { isChecked, REPO_ROOT } from './config.mjs';
import { git } from './git.mjs';
import { readComments } from './scan.mjs';

function removedRanges(comments) {
  const containersHoldingDirectives = new Set(
    comments
      .filter((comment) => comment.directive && comment.container)
      .map((comment) => comment.container.start)
  );
  const ranges = comments
    .filter((comment) => !comment.directive)
    .map(({ start, end, container }) =>
      container && !containersHoldingDirectives.has(container.start)
        ? container
        : { start, end }
    );
  return ranges.filter(
    (range, index) => index === 0 || range.start >= ranges[index - 1].end
  );
}

export function codeShape(file, text) {
  const { comments, lostTrack } = readComments(file, text);
  if (lostTrack) return null;
  let code = '';
  let at = 0;
  for (const { start, end } of removedRanges(comments)) {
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
  const base = git(['merge-base', ref, 'HEAD']).trim();
  const changed = git(['diff', '--name-only', '-z', base, '--'])
    .split('\0')
    .filter((file) => file !== '' && isChecked(file));
  const report = [];
  for (const file of changed) {
    const absolute = path.join(REPO_ROOT, file);
    if (!existsSync(absolute)) {
      report.push({ file, reason: 'deleted' });
      continue;
    }
    let before;
    try {
      before = git(['show', `${base}:${file}`], { quiet: true });
    } catch {
      report.push({ file, reason: 'added' });
      continue;
    }
    const shapeBefore = codeShape(file, before);
    const shapeAfter = codeShape(file, readFileSync(absolute, 'utf8'));
    if (shapeBefore === null || shapeAfter === null) {
      report.push({ file, reason: 'unreadable' });
    } else if (shapeBefore !== shapeAfter) {
      report.push({ file, reason: 'code changed' });
    }
  }
  return { base, changed: changed.length, report };
}
