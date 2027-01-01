import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { z } from 'zod';

export const root = fileURLToPath(new URL('../../../', import.meta.url));
const lucide = dirname(
  createRequire(import.meta.url).resolve('lucide-react/package.json')
);
const read = (file) => readFileSync(join(lucide, file), 'utf8');
export const license = read('LICENSE');
export const version = z
  .literal('1.56.0')
  .parse(JSON.parse(read('package.json')).version);

const slug = z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/);
const number = z.string().regex(/^-?(?:\d+\.?\d*|\.\d+)$/);
const key = z.string().regex(/^[a-z0-9]+$/);
const points = z.string().regex(/^[\d., -]+$/);
const part = (tag, attrs) =>
  z.tuple([z.literal(tag), z.strictObject({ ...attrs, key })]);
const element = z.union([
  part('path', { d: z.string().regex(/^[MLHVCSQTAZmlhvcsqtaz\d., -]+$/) }),
  part('circle', {
    cx: number,
    cy: number,
    r: number,
    fill: z.literal('currentColor').optional(),
  }),
  part('ellipse', { cx: number, cy: number, rx: number, ry: number }),
  part('rect', {
    x: number,
    y: number,
    width: number,
    height: number,
    rx: number.optional(),
    ry: number.optional(),
  }),
  part('line', { x1: number, y1: number, x2: number, y2: number }),
  part('polygon', { points }),
  part('polyline', { points }),
]);
const icon = z.strictObject({
  name: slug,
  size: z.literal(24),
  node: z.array(element).min(1),
  aliases: z.array(slug).default([]),
});

export async function catalog() {
  const index = read('dist/esm/icons/index.mjs');
  const exported = [
    ...index.matchAll(
      /export \{ default as (\w+) \} from '\.\/([a-z0-9-]+)\.mjs';/g
    ),
  ];
  const all = await Promise.all(
    exported.map(async ([, component, slug]) => {
      const file = join(lucide, 'dist/esm/icons', slug + '.mjs');
      const { __iconData } = await import(pathToFileURL(file).href);
      const data = icon.parse(__iconData);
      if (data.name !== slug)
        throw new Error('Unexpected Lucide module ' + slug);
      return { ...data, component };
    })
  );
  const unique = new Set(all.map(({ name }) => name));
  if (unique.size !== 1879 || all.length !== unique.size)
    throw new Error('Review the Lucide catalog before regeneration');
  return all.sort((a, b) => (a.name < b.name ? -1 : 1));
}
