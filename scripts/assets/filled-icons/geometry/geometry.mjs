import { readFileSync, realpathSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { z } from 'zod';
import { serialize } from './serialize.mjs';
import { oval, sourcePath } from './source.mjs';

export { box, oval } from './source.mjs';

async function canvasKit() {
  const flutter = Bun.which('flutter');
  if (!flutter) throw new Error('Use Flutter 3.47.9 on PATH to redraw icons');
  const cache = join(dirname(realpathSync(flutter)), 'cache');
  const sdk = z
    .object({ frameworkVersion: z.string() })
    .parse(
      JSON.parse(readFileSync(join(cache, 'flutter.version.json'), 'utf8'))
    );
  if (sdk.frameworkVersion !== '3.47.9')
    throw new Error(
      'Redraw with Flutter 3.47.9 on PATH. Found ' + sdk.frameworkVersion
    );
  const dir = join(cache, 'dart-sdk/bin/resources/devtools/canvaskit');
  const { default: init } = await import(
    pathToFileURL(join(dir, 'canvaskit.js')).href
  );
  const wasm = new WebAssembly.Module(
    readFileSync(join(dir, 'canvaskit.wasm'))
  );
  return init({
    instantiateWasm(imports, ready) {
      const instance = new WebAssembly.Instance(wasm, imports);
      ready(instance, wasm);
      return instance.exports;
    },
  });
}

let skia;
export async function initGeometry() {
  skia ??= await canvasKit();
}

const circles = new Map();
export function paths(icon) {
  return icon.node.map((element) => {
    const d = sourcePath(element);
    const [tag, a] = element;
    if (tag === 'circle') circles.set(d, [+a.cx, +a.cy, +a.r]);
    return d;
  });
}

function disc(input, spread) {
  const [x, y, r] = circles.get(input);
  if (r + spread <= 0) throw new Error('Collapsed disc');
  return path(oval(x, y, r + spread));
}

const allocated = [];

function keep(p) {
  if (!p) throw new Error('Invalid geometry');
  allocated.push(p);
  return p;
}

const path = (p) =>
  typeof p === 'string' ? keep(skia.Path.MakeFromSVGString(p)) : p;
const op = (a, b, mode) => keep(skia.Path.MakeFromOp(path(a), path(b), mode));

export function splitBody(parts) {
  const sizes = parts.map((part) => {
    const [x, y, right, bottom] = path(part).computeTightBounds();
    return { w: right - x, h: bottom - y };
  });
  const i = sizes.findIndex(({ w, h }, index) =>
    sizes.every((s, j) => j === index || (w > s.w && h > s.h))
  );
  if (i < 0 || parts.length < 2)
    throw new Error('Expected one larger body and smaller details');
  return { body: parts[i], details: parts.filter((_, j) => j !== i) };
}

export function union(...shapes) {
  const parts = shapes.flat().map(path);
  return parts.reduce((a, b) => op(a, b, skia.PathOp.Union));
}

export const cut = (base, ...holes) =>
  op(base, union(...holes), skia.PathOp.Difference);

export function stroke(input, width = 2.6) {
  if (Array.isArray(input)) return union(input.map((p) => stroke(p, width)));
  const circle = circles.get(input);
  if (circle && circle[2] <= width / 2) return disc(input, width / 2);
  return keep(
    path(input).makeStroked({
      width,
      cap: skia.StrokeCap.Round,
      join: skia.StrokeJoin.Round,
      precision: 4,
    })
  );
}

export function solid(input, spread = 0.65) {
  if (Array.isArray(input)) return union(input.map((p) => solid(p, spread)));
  if (circles.has(input)) return disc(input, spread);
  const shape = path(
    typeof input === 'string' && !/[zZ]$/.test(input) ? input + 'Z' : input
  );
  if (!spread) return shape;
  const edge = stroke(shape, 2 * Math.abs(spread));
  return spread > 0 ? union(shape, edge) : cut(shape, edge);
}

export function layer(base, front, gap = 1.55) {
  return union(cut(base, solid(front, gap)), front);
}

function visible(contour) {
  const shape = path(contour);
  const [x, y, right, bottom] = shape.computeTightBounds();
  const w = right - x,
    h = bottom - y;
  if (Math.min(w, h) < 0.65 || w * h < 1.5) return false;
  if (w * h >= 24) return true;
  const step = 0.25;
  let ink = 0;
  for (let row = y + step / 2; row < bottom; row += step) {
    for (let col = x + step / 2; col < right; col += step) {
      if (shape.contains(col, row)) ink += step * step;
      if (ink >= 1.85) return true;
    }
  }
  return false;
}

export function compose(icon, paint) {
  try {
    const result = path(paint(paths(icon), icon));
    const outline = union(result, result);
    if (outline.isEmpty()) throw new Error('Empty silhouette');
    const d = serialize(outline)
      .match(/M[^M]*/g)
      .filter(visible)
      .join('');
    if (!d) throw new Error('No visible contours');
    const [x, y, right, bottom] = path(d).computeTightBounds();
    if (!(x >= -0.01 && y >= -0.01 && right <= 24.01 && bottom <= 24.01)) {
      throw new Error(`Out of bounds [${x}, ${y}, ${right}, ${bottom}]`);
    }
    return d;
  } catch (err) {
    throw new Error(icon.name + ' — ' + err.message, { cause: err });
  } finally {
    for (const p of allocated) p.delete();
    allocated.length = 0;
    circles.clear();
  }
}
