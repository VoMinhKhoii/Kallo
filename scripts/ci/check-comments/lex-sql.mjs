const DOLLAR_TAG = /\$(?:[A-Za-z_][A-Za-z0-9_]*)?\$/y;
const OPENS_A_BODY =
  /\b(as|do(\s+language\s+\w+)?)(\s|\/\*[\s\S]*?\*\/|--[^\n]*\n)*$/i;

const isEscapeStringPrefix = (text, quoteAt) =>
  /[Ee]/.test(text[quoteAt - 1] ?? '') && !/\w/.test(text[quoteAt - 2] ?? ' ');

export function findSqlComments(text) {
  const comments = [];
  const openBodies = [];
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
  const takeNestedBlockComment = () => {
    const start = i;
    let depth = 0;
    while (i < n) {
      if (text[i] === '/' && text[i + 1] === '*') {
        depth++;
        i += 2;
      } else if (text[i] === '*' && text[i + 1] === '/') {
        depth--;
        i += 2;
        if (depth === 0) break;
      } else i++;
    }
    if (depth > 0) lose(start, 'a block comment never closes');
    comments.push({ start, end: i });
  };
  const skipQuoted = (quote, backslashEscapes) => {
    const start = i;
    i++;
    while (i < n) {
      if (backslashEscapes && text[i] === '\\') i += 2;
      else if (text[i] === quote && text[i + 1] === quote) i += 2;
      else if (text[i] === quote) {
        i++;
        return;
      } else i++;
    }
    lose(start, 'a quoted string never closes');
  };

  const dollarTagAt = (at) => {
    if (/[\w$]/.test(text[at - 1] ?? ' ')) return null;
    DOLLAR_TAG.lastIndex = at;
    return DOLLAR_TAG.exec(text)?.[0] ?? null;
  };
  const stepDollarQuote = (tag) => {
    if (OPENS_A_BODY.test(text.slice(Math.max(0, i - 200), i))) {
      openBodies.push(tag);
      i += tag.length;
    } else {
      const close = text.indexOf(tag, i + tag.length);
      if (close === -1) lose(i, 'a dollar-quoted string never closes');
      i = close === -1 ? n : close + tag.length;
    }
  };
  const closesBody = () => {
    const tag = openBodies.at(-1);
    return tag !== undefined && text.startsWith(tag, i) ? tag : null;
  };

  while (i < n) {
    const ch = text[i];
    const bodyEnd = ch === '$' ? closesBody() : null;
    if (bodyEnd !== null) {
      openBodies.pop();
      i += bodyEnd.length;
      continue;
    }
    const tag = ch === '$' ? dollarTagAt(i) : null;
    const next = text[i + 1];
    if (ch === '-' && next === '-') takeLineComment();
    else if (ch === '/' && next === '*') takeNestedBlockComment();
    else if (ch === "'") skipQuoted("'", isEscapeStringPrefix(text, i));
    else if (ch === '"') skipQuoted('"', false);
    else if (tag !== null) stepDollarQuote(tag);
    else i++;
  }
  if (openBodies.length > 0) lose(n, 'a function or DO body never closes');
  return { comments, lostTrack };
}
