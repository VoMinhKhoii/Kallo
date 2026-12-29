import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { isChecked, isDirective, languageFor, REPO_ROOT } from './config.mjs';
import { git } from './git.mjs';

export function sourceFiles() {
  return git(['ls-files', '--cached', '--others', '--exclude-standard', '-z'])
    .split('\0')
    .filter(
      (file) =>
        file !== '' && isChecked(file) && existsSync(path.join(REPO_ROOT, file))
    )
    .sort();
}

function lineStarts(text) {
  const starts = [0];
  for (let i = 0; i < text.length; i++) {
    if (text[i] === '\n') starts.push(i + 1);
  }
  return starts;
}

function lineAt(starts, offset) {
  let low = 0;
  let high = starts.length - 1;
  while (low < high) {
    const middle = (low + high + 1) >> 1;
    if (starts[middle] <= offset) low = middle;
    else high = middle - 1;
  }
  return low + 1;
}

export function readComments(file, text) {
  const language = languageFor(file);
  if (language === null) return { comments: [], lostTrack: null };
  const starts = lineStarts(text);
  const result = language.lex(text);
  const comments = result.comments.map(({ start, end, container }) => {
    const line = lineAt(starts, start);
    const commentText = text.slice(start, end);
    return {
      start,
      end,
      container,
      line,
      endLine: lineAt(starts, Math.max(start, end - 1)),
      ownLine: /^\s*\{?\s*$/.test(text.slice(starts[line - 1], start)),
      text: commentText,
      directive: isDirective(language, commentText),
    };
  });
  const lostTrack = result.lostTrack && {
    line: lineAt(starts, result.lostTrack.at),
    reason: result.lostTrack.reason,
  };
  return { comments, lostTrack };
}

export function counted(comments) {
  return comments.filter((comment) => !comment.directive);
}

export function commentLineCount(comments) {
  const lines = new Set();
  for (const { line, endLine } of comments) {
    for (let at = line; at <= endLine; at++) lines.add(at);
  }
  return lines.size;
}

export function scanComments(files = sourceFiles()) {
  const scanned = new Map();
  for (const file of files) {
    const text = readFileSync(path.join(REPO_ROOT, file), 'utf8');
    const { comments, lostTrack } = readComments(file, text);
    const kept = counted(comments);
    if (kept.length > 0 || lostTrack) {
      scanned.set(file, {
        comments: kept,
        lines: commentLineCount(kept),
        lostTrack,
      });
    }
  }
  return scanned;
}
