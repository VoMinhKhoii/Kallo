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

export function readComments(file, text) {
  const lexer = lexerFor(file);
  if (lexer === null) return { comments: [], lostTrack: null };
  const starts = lineStarts(text);
  const result = lexer(text);
  const all = result.comments.map(({ start, end, container }) => {
    const line = lineAt(starts, start);
    const lineText = text.slice(starts[line - 1], start);
    const commentText = text.slice(start, end);
    return {
      start,
      end,
      container,
      line,
      endLine: lineAt(starts, Math.max(start, end - 1)),
      ownLine: /^\s*\{?\s*$/.test(lineText),
      text: commentText,
      directive: isDirective(commentText),
    };
  });
  const containersHoldingDirectives = new Set(
    all
      .filter((comment) => comment.directive && comment.container)
      .map((comment) => comment.container.start)
  );
  const comments = all
    .filter((comment) => !comment.directive)
    .map(({ directive, ...comment }) =>
      containersHoldingDirectives.has(comment.container?.start)
        ? { ...comment, container: undefined }
        : comment
    );
  const lostTrack = result.lostTrack && {
    line: lineAt(starts, result.lostTrack.at),
    reason: result.lostTrack.reason,
  };
  return { comments, lostTrack };
}

export function commentsInText(file, text) {
  return readComments(file, text).comments;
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
    const { comments, lostTrack } = readComments(file, text);
    if (comments.length > 0 || lostTrack) {
      counts.set(file, {
        comments,
        lines: commentLineCount(comments),
        lostTrack,
      });
    }
  }
  return counts;
}
