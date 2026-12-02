const DOLLAR_TAG = /\$(?:[A-Za-z_][A-Za-z0-9_]*)?\$/y;
const WORD = /[A-Za-z_][A-Za-z0-9_]*/y;

const isEscapeStringPrefix = (text, quoteAt) =>
  /[Ee]/.test(text[quoteAt - 1] ?? '') && !/\w/.test(text[quoteAt - 2] ?? ' ');

export function findSqlComments(text) {
  const comments = [];
  const openBodies = [];
  const recentTokens = [];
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
  const remember = (token) => {
    recentTokens.push(token);
    if (recentTokens.length > 3) recentTokens.shift();
  };
  const opensBody = () => {
    const [third, second, last] = [
      recentTokens.at(-3),
      recentTokens.at(-2),
      recentTokens.at(-1),
    ];
    return (
      last === 'AS' ||
      last === 'DO' ||
      (third === 'DO' && second === 'LANGUAGE')
    );
  };
  const stepDollarQuote = (tag) => {
    if (opensBody()) {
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
      remember('$');
      continue;
    }
    const tag = ch === '$' ? dollarTagAt(i) : null;
    const next = text[i + 1];
    if (ch === '-' && next === '-') takeLineComment();
    else if (ch === '/' && next === '*') takeNestedBlockComment();
    else if (ch === "'" || ch === '"') {
      skipQuoted(ch, ch === "'" && isEscapeStringPrefix(text, i));
      remember(ch);
    } else if (tag !== null) {
      stepDollarQuote(tag);
      remember('$');
    } else if (/[A-Za-z_]/.test(ch)) {
      WORD.lastIndex = i;
      const word = WORD.exec(text)[0];
      i += word.length;
      remember(word.toUpperCase());
    } else {
      if (!/\s/.test(ch)) remember(ch);
      i++;
    }
  }
  if (openBodies.length > 0) lose(n, 'a function or DO body never closes');
  return { comments, lostTrack };
}
