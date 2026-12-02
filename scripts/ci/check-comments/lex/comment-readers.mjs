export function lineCommentEnd(text, at) {
  const end = text.indexOf('\n', at);
  return end === -1 ? text.length : end;
}

export function blockCommentEnd(text, at, { nested }) {
  let depth = 0;
  let i = at;
  while (i < text.length) {
    if (text[i] === '/' && text[i + 1] === '*' && (depth === 0 || nested)) {
      depth++;
      i += 2;
    } else if (text[i] === '*' && text[i + 1] === '/') {
      depth--;
      i += 2;
      if (depth === 0) return { end: i, closed: true };
    } else i++;
  }
  return { end: text.length, closed: false };
}
