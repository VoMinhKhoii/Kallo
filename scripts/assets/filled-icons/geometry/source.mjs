export function oval(x, y, rx, ry = rx) {
  return `M${x} ${y - ry}a${rx} ${ry} 0 1 1 0 ${2 * ry}a${rx} ${ry} 0 1 1 0 ${-2 * ry}Z`;
}

export function box(x, y, w, h, radius = 0) {
  const r = Math.min(radius, w / 2, h / 2);
  if (!r) return `M${x} ${y}h${w}v${h}h${-w}Z`;
  const turn = `a${r} ${r} 0 0 1 `;
  return `M${x + r} ${y}h${w - 2 * r}${turn}${r} ${r}v${h - 2 * r}${turn}${-r} ${r}h${2 * r - w}${turn}${-r} ${-r}v${2 * r - h}${turn}${r} ${-r}Z`;
}

export function sourcePath([tag, a]) {
  switch (tag) {
    case 'path':
      return a.d;
    case 'circle':
      return oval(+a.cx, +a.cy, +a.r);
    case 'ellipse':
      return oval(+a.cx, +a.cy, +a.rx, +a.ry);
    case 'rect':
      return box(+a.x, +a.y, +a.width, +a.height, +(a.rx ?? a.ry ?? 0));
    case 'line':
      return `M${a.x1} ${a.y1}L${a.x2} ${a.y2}`;
    case 'polygon':
      return 'M' + a.points + 'Z';
    case 'polyline':
      return 'M' + a.points;
    default:
      throw new Error('Unsupported element ' + tag);
  }
}
