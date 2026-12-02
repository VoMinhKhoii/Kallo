export const DART = {
  lineComments: true,
  nestedBlocks: true,
  singleQuotes: true,
  tripleQuotes: true,
  rawPrefix: 'r',
  interpolation: { open: '${', close: '}' },
};
export const KOTLIN = {
  lineComments: true,
  nestedBlocks: true,
  singleQuotes: true,
  tripleQuotes: true,
  rawPrefix: null,
  interpolation: { open: '${', close: '}' },
};
export const SWIFT = {
  lineComments: true,
  nestedBlocks: true,
  singleQuotes: false,
  tripleQuotes: true,
  rawPrefix: null,
  interpolation: { open: '\\(', close: ')' },
};
export const CSS = {
  lineComments: false,
  nestedBlocks: false,
  singleQuotes: true,
  tripleQuotes: false,
  rawPrefix: null,
  interpolation: null,
};

const OPENER_FOR = { '}': '{', ')': '(' };
const WORD_CHAR = /[\w$]/;

export function findCFamilyComments(text, language) {
  const comments = [];
  const stack = [{ mode: 'code', closer: null, depth: 0 }];
  const n = text.length;
  let i = 0;

  const takeLineComment = () => {
    const start = i;
    while (i < n && text[i] !== '\n') i++;
    comments.push({ start, end: i });
  };
  const takeBlockComment = () => {
    const start = i;
    let depth = 0;
    while (i < n) {
      if (text[i] === '/' && text[i + 1] === '*') {
        depth++;
        i += 2;
      } else if (text[i] === '*' && text[i + 1] === '/') {
        depth--;
        i += 2;
        if (depth === 0 || !language.nestedBlocks) break;
      } else i++;
    }
    comments.push({ start, end: i });
  };
  const isRawPrefixed = () =>
    language.rawPrefix !== null &&
    text[i - 1] === language.rawPrefix &&
    !WORD_CHAR.test(text[i - 2] ?? ' ');
  const openString = (quote) => {
    const triple =
      language.tripleQuotes && text[i + 1] === quote && text[i + 2] === quote;
    stack.push({ mode: 'string', quote, triple, raw: isRawPrefixed() });
    i += triple ? 3 : 1;
  };

  const stepString = (frame) => {
    const ch = text[i];
    const interpolation = language.interpolation;
    if (!frame.raw && interpolation && text.startsWith(interpolation.open, i)) {
      stack.push({ mode: 'code', closer: interpolation.close, depth: 0 });
      i += interpolation.open.length;
    } else if (ch === '\\' && !frame.raw) i += 2;
    else if (frame.triple && text.startsWith(frame.quote.repeat(3), i)) {
      stack.pop();
      i += 3;
    } else if (!frame.triple && (ch === frame.quote || ch === '\n')) {
      stack.pop();
      i++;
    } else i++;
  };

  const stepCode = (frame) => {
    const ch = text[i];
    const next = text[i + 1];
    if (language.lineComments && ch === '/' && next === '/')
      return takeLineComment();
    if (ch === '/' && next === '*') return takeBlockComment();
    if (ch === '"' || (ch === "'" && language.singleQuotes))
      return openString(ch);
    if (frame.closer !== null && ch === OPENER_FOR[frame.closer]) frame.depth++;
    else if (frame.closer !== null && ch === frame.closer) {
      if (frame.depth === 0) stack.pop();
      else frame.depth--;
    }
    i++;
  };

  while (i < n) {
    const frame = stack[stack.length - 1];
    if (frame.mode === 'string') stepString(frame);
    else stepCode(frame);
  }
  return comments;
}
