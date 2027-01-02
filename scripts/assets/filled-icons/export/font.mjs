import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';

export function codePoint(index) {
  const point = 0xe000 + index;
  if (point > 0xf8ff) throw new Error('Exhausted the private glyph range');
  return point;
}

export function fontInput(icons, license) {
  const glyphs = icons.map(({ name, d }, index) => ({
    name,
    d,
    code: codePoint(index),
  }));
  const id = createHash('sha256')
    .update(JSON.stringify({ glyphs, license }))
    .digest('hex');
  return { glyphs, id, license };
}

export function buildFont(input) {
  const script = fileURLToPath(new URL('build_font.py', import.meta.url));
  return execFileSync('python3', [script], {
    input: JSON.stringify(input),
    maxBuffer: 8 * 1024 * 1024,
  });
}
