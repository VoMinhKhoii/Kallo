const isEscapeStringPrefix = (text, quoteAt) =>
  /[Ee]/.test(text[quoteAt - 1] ?? '') && !/\w/.test(text[quoteAt - 2] ?? ' ');

export function findSqlComments(text) {
  const comments = [];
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

  while (i < n) {
    const ch = text[i];
    const next = text[i + 1];
    if (ch === '-' && next === '-') takeLineComment();
    else if (ch === '/' && next === '*') takeNestedBlockComment();
    else if (ch === "'") skipQuoted("'", isEscapeStringPrefix(text, i));
    else if (ch === '"') skipQuoted('"', false);
    else i++;
  }
  return comments;
}
