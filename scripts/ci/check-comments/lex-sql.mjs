const DOLLAR_TAG = /\$(?:[A-Za-z_][A-Za-z0-9_]*)?\$/y;
const OPENS_A_BODY = /\b(as|do)\s*$/i;

const isEscapeStringPrefix = (text, quoteAt) =>
  /[Ee]/.test(text[quoteAt - 1] ?? '') && !/\w/.test(text[quoteAt - 2] ?? ' ');

export function findSqlComments(text) {
  const comments = [];
  const openBodies = [];
  const n = text.length;
  let i = 0;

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
    comments.push({ start, end: i });
  };
  const skipQuoted = (quote, backslashEscapes) => {
    i++;
    while (i < n) {
      if (backslashEscapes && text[i] === '\\') i += 2;
      else if (text[i] === quote && text[i + 1] === quote) i += 2;
      else if (text[i] === quote) {
        i++;
        return;
      } else i++;
    }
  };

  const dollarTagAt = (at) => {
    if (/[\w$]/.test(text[at - 1] ?? ' ')) return null;
    DOLLAR_TAG.lastIndex = at;
    return DOLLAR_TAG.exec(text)?.[0] ?? null;
  };
  const stepDollarQuote = (tag) => {
    if (openBodies.at(-1) === tag) {
      openBodies.pop();
      i += tag.length;
    } else if (OPENS_A_BODY.test(text.slice(Math.max(0, i - 40), i))) {
      openBodies.push(tag);
      i += tag.length;
    } else {
      const close = text.indexOf(tag, i + tag.length);
      i = close === -1 ? n : close + tag.length;
    }
  };

  while (i < n) {
    const ch = text[i];
    const tag = ch === '$' ? dollarTagAt(i) : null;
    const next = text[i + 1];
    if (ch === '-' && next === '-') takeLineComment();
    else if (ch === '/' && next === '*') takeNestedBlockComment();
    else if (ch === "'") skipQuoted("'", isEscapeStringPrefix(text, i));
    else if (ch === '"') skipQuoted('"', false);
    else if (tag !== null) stepDollarQuote(tag);
    else i++;
  }
  return comments;
}
