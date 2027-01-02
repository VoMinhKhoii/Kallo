import { cut, layer, oval, stroke, union } from '../geometry/geometry.mjs';

export function keyBadge(base, x, y, spread = 0) {
  const stem = stroke(
    [`M${x} ${y - 8 - spread}v7`, `M${x} ${y - 6 - spread}h2`],
    2.28
  );
  return cut(
    layer(base, union(oval(x, y, 3.14 + spread), stem)),
    oval(x, y, 1.19 + spread)
  );
}

export function rupee() {
  return stroke(
    [
      'M8.72 6.77H15.9',
      'M8.72 10H15.9',
      'M10.6 6.77A3.22 3.22 0 0 1 10.6 13.21H8.8L13.88 17.79',
    ],
    1.8
  );
}

export function timepiece(x, y, r, hands) {
  return cut(oval(x, y, r), stroke(hands, r > 8 ? 2.2 : 1.8));
}

export function gear(x, y) {
  const spokes = Array.from({ length: 8 }, (_, i) => {
    const angle = ((2 * i + 1) * Math.PI) / 8;
    const at = (r) =>
      [x + r * Math.cos(angle), y + r * Math.sin(angle)].join(' ');
    return 'M' + at(3) + 'L' + at(4.08);
  });
  return cut(union(oval(x, y, 3.6), stroke(spokes, 1.95)), oval(x, y, 1.55));
}
