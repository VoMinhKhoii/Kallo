import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { isDirective, isExempt, lexerFor, REPO_ROOT } from './config.mjs';

export function sourceFiles() {
  const listed = execFileSync(
    'git',
    ['ls-files', '--cached', '--others', '--exclude-standard', '-z'],
    { cwd: REPO_ROOT, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 }
  );
  return listed
    .split('\0')
    .filter(
      (file) =>
        file !== '' &&
        lexerFor(file) !== null &&
        !isExempt(file) &&
        existsSync(path.join(REPO_ROOT, file))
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

export function commentsInText(file, text) {
  const lexer = lexerFor(file);
  if (lexer === null) return [];
  const starts = lineStarts(text);
  return lexer(text)
    .map(({ start, end, container }) => {
      const line = lineAt(starts, start);
      const lineText = text.slice(starts[line - 1], start);
      return {
        start,
        end,
        container,
        line,
        endLine: lineAt(starts, Math.max(start, end - 1)),
        ownLine: /^\s*\{?\s*$/.test(lineText),
        text: text.slice(start, end),
      };
    })
    .filter((comment) => !isDirective(comment.text));
}

export function commentLineCount(comments) {
  const lines = new Set();
  for (const { line, endLine } of comments) {
    for (let at = line; at <= endLine; at++) lines.add(at);
  }
  return lines.size;
}

export function scanComments(files = sourceFiles()) {
  const counts = new Map();
  for (const file of files) {
    const text = readFileSync(path.join(REPO_ROOT, file), 'utf8');
    const comments = commentsInText(file, text);
    if (comments.length > 0) {
      counts.set(file, { comments, lines: commentLineCount(comments) });
    }
  }
  return counts;
}
