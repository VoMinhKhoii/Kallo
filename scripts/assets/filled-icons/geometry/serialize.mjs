const round = (v) => String(Math.round(v * 100) / 100);

export function serialize(path) {
  const commands = path.toCmds();
  let d = '';
  let x, y;
  let i = 0;
  while (i < commands.length) {
    const op = commands[i++];
    if (op === 5) {
      d += 'Z';
      continue;
    }
    const length = [2, 2, 4, 5, 6][op];
    if (!length) throw new Error('Unknown Skia path command ' + op);
    const args = Array.from(commands.subarray(i, i + length));
    i += length;
    let code = 'MLQCC'[op];
    if (op === 3) {
      const w = args.pop();
      const k = (4 * w) / (3 * (1 + w));
      const [cx, cy, ex, ey] = args;
      args.splice(
        0,
        2,
        x + k * (cx - x),
        y + k * (cy - y),
        ex + k * (cx - ex),
        ey + k * (cy - ey)
      );
    }
    const [endX, endY] = args.slice(-2);
    if (op === 1 && round(y) === round(endY)) {
      args.pop();
      code = 'H';
    } else if (op === 1 && round(x) === round(endX)) {
      args.shift();
      code = 'V';
    }
    if (op !== 1 || round(x) !== round(endX) || round(y) !== round(endY)) {
      d += code + args.map(round).join(' ');
    }
    x = endX;
    y = endY;
  }
  return d.replaceAll(' -', '-');
}
