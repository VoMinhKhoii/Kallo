import { blockCommentEnd, lineCommentEnd } from './comment-readers.mjs';

const KEYWORDS_BEFORE_AN_EXPRESSION = new Set([
  'await',
  'case',
  'default',
  'delete',
  'do',
  'else',
  'extends',
  'in',
  'instanceof',
  'new',
  'of',
  'return',
  'throw',
  'typeof',
  'void',
  'yield',
]);
const CONTROL_KEYWORDS = new Set(['if', 'while', 'for', 'with']);

const IDENTIFIER_START = /[A-Za-z_$\u0080-￿]/;
const IDENTIFIER_PART = /[\w$\u0080-￿]/;
const NUMBER_PART = /[\w.]/;
const JSX_TAG_START = /[A-Za-z_$>]/;
const TAG_NAME = /[A-Za-z_$][\w$]*/y;
const CLOSING_TAG = /<\/\s*[\p{L}\p{N}_$.:-]*\s*>/uy;

export function findJsComments(text, { jsx = false } = {}) {
  const comments = [];
  const codeFrame = (container) => ({
    mode: 'code',
    braces: 0,
    parens: [],
    container,
  });
  const stack = [codeFrame(null)];
  const n = text.length;
  let i = 0;
  let expressionAllowed = true;
  let lastWord = '';
  let afterDot = false;
  let newlineBefore = false;
  let lostTrack = null;
  const lose = (at, reason) => {
    lostTrack ??= { at, reason };
  };

  const takeLineComment = () => {
    const start = i;
    i = lineCommentEnd(text, i);
    comments.push({ start, end: i });
  };
  const takeBlockComment = () => {
    const start = i;
    const { end, closed } = blockCommentEnd(text, i, { nested: false });
    if (!closed) lose(start, 'a block comment never closes');
    i = end;
    comments.push({ start, end: i });
  };
  const skipQuoted = (quote) => {
    const start = i;
    i++;
    while (i < n && text[i] !== quote && text[i] !== '\n') {
      i += text[i] === '\\' ? 2 : 1;
    }
    if (text[i] !== quote)
      lose(start, 'a string runs past the end of its line');
    i++;
  };
  const skipRegex = () => {
    const start = i;
    i++;
    let inClass = false;
    let closed = false;
    while (i < n && text[i] !== '\n') {
      const ch = text[i];
      if (ch === '\\') {
        i += 2;
        continue;
      }
      i++;
      if (ch === '[') inClass = true;
      else if (ch === ']') inClass = false;
      else if (ch === '/' && !inClass) {
        closed = true;
        break;
      }
    }
    if (!closed) lose(start, 'a regex literal runs past the end of its line');
    while (i < n && IDENTIFIER_PART.test(text[i])) i++;
  };
  const markJsxContainer = ({ start, firstComment }, close) => {
    const inside = comments.slice(firstComment);
    if (inside.length === 0) return;
    let at = start + 1;
    for (const comment of inside) {
      if (text.slice(at, comment.start).trim() !== '') return;
      at = comment.end;
    }
    if (text.slice(at, close).trim() !== '') return;
    for (const comment of inside) comment.container = { start, end: close + 1 };
  };
  const leaveFrame = () => {
    const frame = stack.pop();
    if (frame.container) markJsxContainer(frame.container, i);
    i++;
    expressionAllowed = false;
  };
  const skipSpace = (at) => {
    while (at < n && /\s/.test(text[at])) at++;
    return at;
  };
  const readTagName = (at) => {
    TAG_NAME.lastIndex = at;
    const match = TAG_NAME.exec(text);
    return match === null ? null : { name: match[0], end: TAG_NAME.lastIndex };
  };
  const lineEndFrom = (at) => {
    const end = text.indexOf('\n', at);
    return end === -1 ? n : end;
  };
  const closesOnSameLine = (name, from) => {
    const lineEnd = lineEndFrom(from);
    let at = text.indexOf(`</${name}`, from);
    while (at !== -1 && at < lineEnd) {
      if (/[\s>]/.test(text[at + 2 + name.length] ?? '')) return true;
      at = text.indexOf(`</${name}`, at + 1);
    }
    return false;
  };
  const closingParen = (open) => {
    let depth = 0;
    for (let at = open; at < n; at++) {
      const ch = text[at];
      if (ch === '<' && text[at + 1] === '/') return -1;
      if (ch === '"' || ch === "'" || ch === '`') {
        const lineEnd = lineEndFrom(at);
        let close = at + 1;
        while (close < lineEnd && text[close] !== ch) {
          close += text[close] === '\\' ? 2 : 1;
        }
        if (close < lineEnd) at = close;
      } else if (ch === '(') depth++;
      else if (ch === ')' && --depth === 0) return at;
    }
    return -1;
  };
  const startsSignature = (tagName, close) => {
    let open = close + 1;
    while (text[open] === ' ' || text[open] === '\t') open++;
    if (text[open] !== '(' || closesOnSameLine(tagName, close)) return false;
    const end = closingParen(open);
    if (end === -1) return false;
    const next = skipSpace(end + 1);
    return (
      text.startsWith('=>', next) || text[next] === ':' || text[next] === '{'
    );
  };
  const startsTypeParameters = (at) => {
    let tag = readTagName(at + 1);
    if (tag?.name === 'const') tag = readTagName(skipSpace(tag.end)) ?? tag;
    if (tag === null) return false;
    const after = skipSpace(tag.end);
    if (text[after] === ',' || text[after] === '=') return true;
    if (/^extends\s+[^\s/>=]/.test(text.slice(after, after + 40))) return true;
    return text[after] === '>' && startsSignature(tag.name, after);
  };

  const stepTemplate = () => {
    const ch = text[i];
    if (ch === '\\') i += 2;
    else if (ch === '`') leaveFrame();
    else if (ch === '$' && text[i + 1] === '{') {
      stack.push(codeFrame(null));
      i += 2;
      expressionAllowed = true;
    } else i++;
  };

  const enterTag = (frame) => {
    frame.inTag = true;
    frame.angles = 0;
    i++;
  };
  const closeJsxElement = (frame) => {
    frame.depth--;
    frame.inTag = false;
    if (frame.depth === 0) {
      stack.pop();
      expressionAllowed = false;
    }
  };

  const stepJsxTag = (frame) => {
    const ch = text[i];
    const next = text[i + 1];
    if (ch === '/' && next === '/') takeLineComment();
    else if (ch === '/' && next === '*') takeBlockComment();
    else if (ch === '/' && next === '>') {
      i += 2;
      closeJsxElement(frame);
    } else if (ch === '=' && next === '>' && frame.angles > 0) {
      i += 2;
    } else if (ch === '<') {
      frame.angles++;
      i++;
    } else if (ch === '>' && frame.angles > 0) {
      frame.angles--;
      i++;
    } else if (ch === '>') {
      i++;
      frame.inTag = false;
    } else if (ch === '{') {
      stack.push(codeFrame(null));
      i++;
      expressionAllowed = true;
    } else if (frame.angles > 0 && (ch === '"' || ch === "'")) {
      skipQuoted(ch);
    } else if (frame.angles > 0 && ch === '`') {
      stack.push({ mode: 'template' });
      i++;
    } else if (ch === '"' || ch === "'") {
      const close = text.indexOf(ch, i + 1);
      if (close === -1) lose(i, 'a JSX attribute string never closes');
      i = close === -1 ? n : close + 1;
    } else i++;
  };

  const stepJsxChildren = (frame) => {
    const ch = text[i];
    if (ch === '{') {
      stack.push(codeFrame({ start: i, firstComment: comments.length }));
      i++;
      expressionAllowed = true;
    } else if (ch === '<' && text[i + 1] === '/') {
      CLOSING_TAG.lastIndex = i;
      const tag = CLOSING_TAG.exec(text);
      const close = tag === null ? text.indexOf('>', i) : i + tag[0].length - 1;
      if (close === -1) lose(i, 'a closing JSX tag never closes');
      i = close === -1 ? n : close + 1;
      closeJsxElement(frame);
    } else if (ch === '<') {
      frame.depth++;
      enterTag(frame);
    } else i++;
  };

  const stepCode = (frame) => {
    const ch = text[i];
    const next = text[i + 1];
    if (ch === ' ' || ch === '\t' || ch === '\n' || ch === '\r') {
      if (ch === '\n') newlineBefore = true;
      i++;
      return;
    }
    if (ch === '/' && next === '/') return takeLineComment();
    if (ch === '/' && next === '*') return takeBlockComment();
    const previousWord = lastWord;
    const followsDot = afterDot;
    const followsNewline = newlineBefore;
    lastWord = '';
    afterDot = false;
    newlineBefore = false;
    if (ch === '/') {
      if (expressionAllowed) {
        skipRegex();
        expressionAllowed = false;
      } else {
        i++;
        expressionAllowed = true;
      }
      return;
    }
    if (ch === '"' || ch === "'") {
      skipQuoted(ch);
      expressionAllowed = false;
      return;
    }
    if (ch === '`') {
      stack.push({ mode: 'template' });
      i++;
      return;
    }
    if (ch === '{') {
      frame.braces++;
      i++;
      expressionAllowed = true;
      return;
    }
    if (ch === '}') {
      if (frame.braces === 0 && stack.length > 1) return leaveFrame();
      if (frame.braces === 0) lose(i, 'a closing brace has no opening one');
      frame.braces = Math.max(0, frame.braces - 1);
      i++;
      expressionAllowed = true;
      return;
    }
    if (ch === '(') {
      frame.parens.push(
        CONTROL_KEYWORDS.has(previousWord) ? previousWord : null
      );
      i++;
      expressionAllowed = true;
      return;
    }
    if (ch === ')') {
      if (frame.parens.length === 0) {
        lose(i, 'a closing paren has no opening one');
      }
      i++;
      expressionAllowed = (frame.parens.pop() ?? null) !== null;
      return;
    }
    if (ch === ';' && frame.parens.at(-1) === 'for') {
      frame.parens[frame.parens.length - 1] = 'for;';
      i++;
      expressionAllowed = true;
      return;
    }
    if (ch === ']') {
      i++;
      expressionAllowed = false;
      return;
    }
    if ((ch === '+' || ch === '-') && next === ch) {
      i += 2;
      return;
    }
    if (ch === '!' && next !== '=' && !expressionAllowed && !followsNewline) {
      i++;
      return;
    }
    if (ch === '.' && next === '.' && text[i + 2] === '.') {
      i += 3;
      expressionAllowed = true;
      return;
    }
    if (
      jsx &&
      ch === '<' &&
      expressionAllowed &&
      JSX_TAG_START.test(next ?? '') &&
      !startsTypeParameters(i)
    ) {
      const element = { mode: 'jsx', depth: 1 };
      stack.push(element);
      enterTag(element);
      return;
    }
    if (ch === '#' && i === 0 && next === '!') {
      while (i < n && text[i] !== '\n') i++;
      return;
    }
    if (IDENTIFIER_START.test(ch) || ch === '#') {
      const start = i;
      i++;
      while (i < n && IDENTIFIER_PART.test(text[i])) i++;
      const word = text.slice(start, i);
      if (followsDot) {
        expressionAllowed = false;
        return;
      }
      lastWord = word === 'await' && previousWord === 'for' ? 'for' : word;
      expressionAllowed =
        KEYWORDS_BEFORE_AN_EXPRESSION.has(word) &&
        (word !== 'of' || frame.parens.at(-1) === 'for');
      return;
    }
    if (/\d/.test(ch) || (ch === '.' && /\d/.test(next ?? ''))) {
      while (i < n && NUMBER_PART.test(text[i])) i++;
      expressionAllowed = false;
      return;
    }
    afterDot = ch === '.';
    i++;
    expressionAllowed = true;
  };

  while (i < n) {
    const frame = stack[stack.length - 1];
    if (frame.mode === 'template') stepTemplate();
    else if (frame.mode === 'jsx' && frame.inTag) stepJsxTag(frame);
    else if (frame.mode === 'jsx') stepJsxChildren(frame);
    else stepCode(frame);
  }
  if (stack.length > 1) {
    lose(
      n,
      `a ${stack.at(-1).mode} block is still open at the end of the file`
    );
  }
  return { comments, lostTrack };
}
