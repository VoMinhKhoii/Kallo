const KEYWORDS_BEFORE_AN_EXPRESSION = new Set([
  'await',
  'case',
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

const IDENTIFIER_START = /[A-Za-z_$\u0080-￿]/;
const IDENTIFIER_PART = /[\w$\u0080-￿]/;
const NUMBER_PART = /[\w.]/;
const JSX_TAG_START = /[A-Za-z_$>]/;

export function findJsComments(text, { jsx = false } = {}) {
  const comments = [];
  const stack = [{ mode: 'code', braces: 0 }];
  const n = text.length;
  let i = 0;
  let expressionAllowed = true;

  const takeLineComment = () => {
    const start = i;
    while (i < n && text[i] !== '\n') i++;
    comments.push({ start, end: i });
  };
  const takeBlockComment = () => {
    const start = i;
    const close = text.indexOf('*/', i + 2);
    i = close === -1 ? n : close + 2;
    comments.push({ start, end: i });
  };
  const skipQuoted = (quote) => {
    i++;
    while (i < n && text[i] !== quote && text[i] !== '\n') {
      i += text[i] === '\\' ? 2 : 1;
    }
    i++;
  };
  const skipRegex = () => {
    i++;
    let inClass = false;
    while (i < n && text[i] !== '\n') {
      const ch = text[i];
      if (ch === '\\') {
        i += 2;
        continue;
      }
      i++;
      if (ch === '[') inClass = true;
      else if (ch === ']') inClass = false;
      else if (ch === '/' && !inClass) break;
    }
    while (i < n && IDENTIFIER_PART.test(text[i])) i++;
  };
  const leaveFrame = () => {
    stack.pop();
    i++;
    expressionAllowed = false;
  };

  const stepTemplate = () => {
    const ch = text[i];
    if (ch === '\\') i += 2;
    else if (ch === '`') leaveFrame();
    else if (ch === '$' && text[i + 1] === '{') {
      stack.push({ mode: 'code', braces: 0 });
      i += 2;
      expressionAllowed = true;
    } else i++;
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
    } else if (ch === '>') {
      i++;
      frame.inTag = false;
    } else if (ch === '{') {
      stack.push({ mode: 'code', braces: 0 });
      i++;
      expressionAllowed = true;
    } else if (ch === '"' || ch === "'") {
      const close = text.indexOf(ch, i + 1);
      i = close === -1 ? n : close + 1;
    } else i++;
  };

  const stepJsxChildren = (frame) => {
    const ch = text[i];
    if (ch === '{') {
      stack.push({ mode: 'code', braces: 0 });
      i++;
      expressionAllowed = true;
    } else if (ch === '<' && text[i + 1] === '/') {
      const close = text.indexOf('>', i);
      i = close === -1 ? n : close + 1;
      closeJsxElement(frame);
    } else if (ch === '<') {
      frame.depth++;
      frame.inTag = true;
      i++;
    } else i++;
  };

  const stepCode = (frame) => {
    const ch = text[i];
    const next = text[i + 1];
    if (ch === ' ' || ch === '\t' || ch === '\n' || ch === '\r') {
      i++;
      return;
    }
    if (ch === '/' && next === '/') return takeLineComment();
    if (ch === '/' && next === '*') return takeBlockComment();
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
      frame.braces = Math.max(0, frame.braces - 1);
      i++;
      expressionAllowed = false;
      return;
    }
    if (ch === ')' || ch === ']') {
      i++;
      expressionAllowed = false;
      return;
    }
    if (
      jsx &&
      ch === '<' &&
      expressionAllowed &&
      JSX_TAG_START.test(next ?? '')
    ) {
      stack.push({ mode: 'jsx', depth: 1, inTag: true });
      i++;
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
      expressionAllowed = KEYWORDS_BEFORE_AN_EXPRESSION.has(
        text.slice(start, i)
      );
      return;
    }
    if (/\d/.test(ch) || (ch === '.' && /\d/.test(next ?? ''))) {
      while (i < n && NUMBER_PART.test(text[i])) i++;
      expressionAllowed = false;
      return;
    }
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
  return comments;
}
