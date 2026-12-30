import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import * as icons from '@kallo/icons';
import { renderToStaticMarkup } from 'react-dom/server';
import sharp from 'sharp';
import { describe, expect, it } from 'vitest';
import { designs } from '../art/art.mjs';
import { catalog, license } from '../catalog.mjs';
import { compiled } from '../export/compiled.mjs';
import { escapeMarkup, standalone } from '../export/markup.mjs';
import { dartName, reactName } from '../export/runtime.mjs';
import { exportSvg } from '../export/svg.mjs';

const source = await catalog();
const all: Array<(typeof source)[number] & { d: string; method: string }> =
  await compiled(source);

describe('Kallo Filled', () => {
  it('keeps a unique design, a React component and a Flutter constant for each canonical icon', () => {
    expect([...designs(source).keys()].sort()).toEqual(
      source.map((i) => i.name)
    );
    expect(Object.keys(icons).sort()).toEqual(all.map(reactName).sort());
    expect(new Set(all.map(dartName)).size).toBe(all.length);
    expect(new Set(all.map((i) => i.d)).size).toBe(all.length);
    expect(all.filter((i) => !i.method)).toHaveLength(0);
    expect(
      all.find((i) => i.name === 'chart-scatter')?.d.match(/M/g)
    ).toHaveLength(6);
  });

  it('keeps SVG controls, defaults and accessible names on the outer element', () => {
    const svg = renderToStaticMarkup(<icons.HouseFilled />);
    expect(svg).toContain('width="24" height="24" viewBox="0 0 24 24"');
    expect(svg).toContain('fill="currentColor" stroke="none"');
    expect(svg).toContain('aria-hidden="true"');
    expect(svg).toContain('fill-rule="evenodd"');
    const named = renderToStaticMarkup(
      <icons.UsersFilled
        size={18}
        color="tomato"
        aria-label="People"
        className="chosen"
      />
    );
    expect(named).toContain('role="img"');
    expect(named).toContain('aria-label="People"');
    expect(named).not.toContain('aria-hidden');
    expect(named).toContain('width="18" height="18"');
    expect(named).toContain('color="tomato"');
    expect(named).toContain('class="chosen"');
    const titled = renderToStaticMarkup(
      <icons.AppleFilled title="Fruit & nuts" />
    );
    expect(titled).toContain('<title>Fruit &amp; nuts</title>');
    expect(titled).not.toContain('aria-hidden');
  });

  it('ships only the selected component in a production import', () => {
    const dir = mkdtempSync(join(process.cwd(), '.kallo-icons-'));
    try {
      const entry = join(dir, 'nav.ts');
      writeFileSync(entry, "export { HouseFilled } from '@kallo/icons';");
      const script = execFileSync(
        process.execPath,
        ['build', entry, '--target=browser', '--external=react', '--minify'],
        { encoding: 'utf8' }
      );
      expect(script).toContain(all.find((i) => i.name === 'house')!.d);
      expect(script).not.toContain(all.find((i) => i.name === 'apple')!.d);
      expect(script.length).toBeLessThan(4096);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('writes the portable artwork and refuses to mix old names into a new export', () => {
    const dir = mkdtempSync(join(tmpdir(), 'kallo-svg-'));
    const [first, second] = all;
    try {
      exportSvg(dir, [first, second]);
      expect(readFileSync(join(dir, 'LUCIDE-LICENSE'), 'utf8')).toBe(license);
      const read = () =>
        readFileSync(join(dir, 'svg', second.name + '.svg'), 'utf8');
      const svg = standalone(second.d, escapeMarkup(license));
      expect(read()).toBe(svg);
      expect(() => exportSvg(dir, [first])).toThrow('obsolete icon');
      expect(read()).toBe(svg);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it.each([14, 24])(
    'rasterizes every glyph inside its %d px box with visible ink and no spill',
    async (size) => {
      const count = 40;
      const pitch = size + 2;
      const width = count * pitch;
      const height = Math.ceil(all.length / count) * pitch;
      const drawings = all.map(({ d }, i) => {
        const x = (i % count) * pitch + 1;
        const y = Math.floor(i / count) * pitch + 1;
        return (
          '<path transform="translate(' +
          x +
          ' ' +
          y +
          ') scale(' +
          size / 24 +
          ')" d="' +
          d +
          '"/>'
        );
      });
      const svg =
        '<svg xmlns="http://www.w3.org/2000/svg" width="' +
        width +
        '" height="' +
        height +
        '" fill-rule="evenodd">' +
        drawings.join('') +
        '</svg>';
      const alpha = await sharp(Buffer.from(svg))
        .ensureAlpha()
        .extractChannel('alpha')
        .raw()
        .toBuffer();
      const invalid = all.filter((_, i) => {
        const start =
          Math.floor(i / count) * pitch * width + (i % count) * pitch;
        let ink = 0;
        for (let y = 0; y < pitch; y++) {
          for (let x = 0; x < pitch; x++) {
            const value = alpha[start + y * width + x];
            const border =
              x === 0 || x === pitch - 1 || y === 0 || y === pitch - 1;
            if (border && value > 10) return true;
            ink += value / 255;
          }
        }
        return ink < 0.01 * size ** 2 || ink > 0.9 * size ** 2;
      });
      expect(invalid.map((icon) => icon.name)).toEqual([]);
    }
  );

  it('renders actual transparent openings and solid ink on the 24 grid', async () => {
    const examples: [string, number, number, number, number][] = [
      ['house', 5, 17, 12, 17],
      ['users', 9, 7, 9, 13],
      ['apple', 12, 13, 3, 3],
      ['pencil-line', 9, 15, 18, 6],
      ['camera', 12, 13, 12, 9],
      ['camera-off', 10, 13, 8, 13],
      ['radio-off', 13, 10, 8, 12],
      ['beer-off', 9, 15, 7, 16],
      ['shrimp-off', 9, 14, 17, 10],
      ['webhook-off', 18, 11, 18, 14],
      ['brain-cog', 11, 11, 10, 9],
      ['package-search', 14, 17, 17, 18],
      ['hand-grab', 17, 8, 19, 9],
      ['message-square-check', 3, 5, 13, 10],
      ['message-circle-more', 2, 11, 11, 11],
      ['circle-check', 12, 6, 10, 14],
      ['image-up', 14, 16, 14, 19],
      ['image-down', 14, 19, 14, 16],
      ['file-exclamation-point', 11, 15, 11, 11],
      ['phone-off', 18, 5, 14, 5],
      ['screen-share-off', 19, 5, 19, 8],
      ['volume-off', 21, 10, 18, 10],
      ['square-percent', 10, 8, 8, 8],
    ];
    for (const [name, x, y, gapX, gapY] of examples) {
      const { d } = all.find((i) => i.name === name)!;
      const svg = standalone(d, escapeMarkup(license));
      expect(svg).toContain(escapeMarkup(license));
      const alpha = await sharp(Buffer.from(svg))
        .ensureAlpha()
        .extractChannel('alpha')
        .raw()
        .toBuffer();
      expect(alpha[y * 24 + x], name + ' ink').toBeGreaterThan(215);
      expect(alpha[gapY * 24 + gapX], name + ' cutout').toBeLessThan(42);
    }
  });

  it('keeps fine details open at 14 px', async () => {
    const openings = [
      [icons.BookKeyFilled, 10, 6],
      [icons.FolderKeyFilled, 11, 11],
      [icons.FileKeyFilled, 2, 11],
      [icons.SquareBottomDashedScissorsFilled, 4, 4],
      [icons.SquareBottomDashedScissorsFilled, 4, 9],
      [icons.ArrowUpAZFilled, 10, 2],
      [icons.ArrowDownZAFilled, 10, 9],
      [icons.ArrowUp01Filled, 10, 3],
      [icons.ArrowDown10Filled, 10, 10],
      [icons.Heading6Filled, 11, 9],
      [icons.DnaFilled, 8, 5],
      [icons.DnaFilled, 5, 8],
      [icons.PackageSearchFilled, 10, 10],
      [icons.BrainCogFilled, 8, 6],
    ] as const;
    for (const [Icon, x, y] of openings) {
      const svg = renderToStaticMarkup(<Icon size={14} />);
      const alpha = await sharp(Buffer.from(svg))
        .ensureAlpha()
        .extractChannel('alpha')
        .raw()
        .toBuffer();
      expect(alpha[y * 14 + x], Icon.name).toBeLessThan(42);
    }
  });
});
