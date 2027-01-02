import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { catalog, license } from '../catalog.mjs';
import { codePoint } from '../export/font.mjs';
import { fontPath, packageRoot } from '../export/runtime.mjs';

const font = readFileSync(fontPath);
const read = (file: string) => readFileSync(join(packageRoot, file), 'utf8');

function table(name: string) {
  const count = font.readUInt16BE(4);
  for (let i = 0; i < count; i++) {
    const offset = 12 + i * 16;
    if (font.toString('ascii', offset, offset + 4) === name) {
      const start = font.readUInt32BE(offset + 8);
      return font.subarray(start, start + font.readUInt32BE(offset + 12));
    }
  }
  throw new Error('Missing TrueType table ' + name);
}

describe('Kallo icon package', () => {
  it('keeps the React and Flutter entries private, versioned together and attributed', () => {
    const manifest = JSON.parse(read('package.json'));
    expect(manifest).toMatchObject({
      name: '@kallo/icons',
      private: true,
      sideEffects: false,
      exports: { '.': './react/filled-icons.ts' },
    });
    const pub = read('pubspec.yaml');
    expect(pub).toContain('name: kallo_icons');
    expect(pub).toContain('publish_to: none');
    expect(pub).toContain('version: ' + manifest.version);
    expect(pub).toContain('family: KalloFilled');
    expect(pub).toContain('asset: assets/KalloFilled.ttf');
    expect(read('lib/kallo_icons.dart')).toContain('@staticIconProvider');
    expect(read('LICENSE')).toContain(license);
    expect(table('name').includes(Buffer.from('Cole Bemis'))).toBe(true);
  });

  it('maps the entire private range to consecutive non-empty TrueType glyphs', async () => {
    const count = (await catalog()).length;
    expect(table('maxp').readUInt16BE(4)).toBe(count + 1);
    const cmap = table('cmap');
    const unicode = cmap.subarray(cmap.readUInt32BE(8));
    expect(unicode.readUInt16BE(0)).toBe(4);
    expect(unicode.readUInt16BE(6)).toBe(4);
    expect(unicode.readUInt16BE(14)).toBe(codePoint(count - 1));
    expect(unicode.readUInt16BE(20)).toBe(codePoint(0));
    expect((codePoint(0) + unicode.readInt16BE(24)) & 0xffff).toBe(1);
    expect(unicode.readUInt16BE(28)).toBe(0);
    const offsets = table('loca');
    const long = table('head').readInt16BE(50) === 1;
    const position = (i: number) =>
      long ? offsets.readUInt32BE(i * 4) : 2 * offsets.readUInt16BE(i * 2);
    const shapes = table('glyf');
    const empty = [];
    for (let i = 1; i <= count; i++) {
      if (
        position(i) >= position(i + 1) ||
        shapes.readInt16BE(position(i)) <= 0
      )
        empty.push(i);
    }
    expect(empty).toEqual([]);
    expect(() => codePoint(0x1900)).toThrow('private glyph range');
  });

  it('verifies the TrueType checksum and square advances', () => {
    let checksum = 0;
    for (let pos = 0; pos < font.length; pos += 4)
      checksum = (checksum + font.readUInt32BE(pos)) >>> 0;
    expect(checksum).toBe(0xb1b0afba);
    const em = table('head').readUInt16BE(18);
    const metrics = table('hhea');
    expect(metrics.readInt16BE(4)).toBe(em);
    expect(metrics.readInt16BE(6)).toBe(0);
    expect(metrics.readUInt16BE(34)).toBe(1);
    expect(table('hmtx').readUInt16BE(0)).toBe(em);
  });
});
