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
  tripleQuotesAreRaw: true,
  rawPrefix: null,
  interpolation: { open: '${', close: '}' },
};
export const SWIFT = {
  lineComments: true,
  nestedBlocks: true,
  singleQuotes: false,
  tripleQuotes: true,
  hashDelimiters: true,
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
  let lostTrack = null;
  const lose = (at, reason) => {
    lostTrack ??= { at, reason };
  };

  const takeLineComment = () => {
    const start = i;
    while (i < n && text[i] !== '\n') i++;
    comments.push({ start, end: i });
  };
  const takeBlockComment = () => {
    const start = i;
    let depth = 0;
    while (i < n) {
      if (
        text[i] === '/' &&
        text[i + 1] === '*' &&
        (depth === 0 || language.nestedBlocks)
      ) {
        depth++;
        i += 2;
      } else if (text[i] === '*' && text[i + 1] === '/') {
        depth--;
        i += 2;
        if (depth === 0 || !language.nestedBlocks) break;
      } else i++;
    }
    if (depth > 0) lose(start, 'a block comment never closes');
    comments.push({ start, end: i });
  };
  const isRawPrefixed = () =>
    language.rawPrefix !== null &&
    text[i - 1] === language.rawPrefix &&
    !WORD_CHAR.test(text[i - 2] ?? ' ');
  const hashesBefore = () => {
    let count = 0;
    while (language.hashDelimiters && text[i - 1 - count] === '#') count++;
    return count;
  };
  const openString = (quote) => {
    const triple =
      language.tripleQuotes && text[i + 1] === quote && text[i + 2] === quote;
    const hashes = hashesBefore();
    const raw = isRawPrefixed();
    const escapePrefix = `\\${'#'.repeat(hashes)}`;
    const interpolation = language.interpolation;
    stack.push({
      mode: 'string',
      start: i,
      triple,
      closer: quote.repeat(triple ? 3 : 1) + '#'.repeat(hashes),
      quote,
      escape:
        raw || (triple && language.tripleQuotesAreRaw) ? null : escapePrefix,
      interpolation:
        raw || interpolation === null
          ? null
          : {
              open: hashes > 0 ? `${escapePrefix}(` : interpolation.open,
              close: interpolation.close,
            },
    });
    i += triple ? 3 : 1;
  };

  const stepString = (frame) => {
    const ch = text[i];
    const interpolation = frame.interpolation;
    if (interpolation && text.startsWith(interpolation.open, i)) {
      stack.push({ mode: 'code', closer: interpolation.close, depth: 0 });
      i += interpolation.open.length;
    } else if (frame.escape && text.startsWith(frame.escape, i)) {
      i += frame.escape.length + 1;
    } else if (text.startsWith(frame.closer, i)) {
      stack.pop();
      i += frame.closer.length;
      if (frame.triple && language.tripleQuotesAreRaw) {
        while (text[i] === frame.quote) i++;
      }
    } else if (!frame.triple && ch === '\n') {
      lose(frame.start, 'a string runs past the end of its line');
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
  if (stack.length > 1) {
    lose(n, `a ${stack.at(-1).mode} is still open at the end of the file`);
  }
  return { comments, lostTrack };
}
