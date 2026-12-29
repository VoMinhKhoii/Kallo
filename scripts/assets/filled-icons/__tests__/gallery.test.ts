import { createRequire } from 'node:module';
import { describe, expect, it } from 'vitest';
import { catalog, license } from '../catalog.mjs';
import { compiled } from '../export/compiled.mjs';
import { gallery } from '../gallery/gallery.mjs';
import { inventory } from '../inventory.mjs';

const { JSDOM, VirtualConsole } = createRequire(import.meta.url)('jsdom');

describe('offline icon gallery', () => {
  it('keeps the comparison, alias lookup, snippets, filters and licenses available without network requests', async () => {
    const source = await catalog();
    const { rows, notes, used } = inventory(source);
    const html = await gallery(await compiled(source), rows);
    expect(html).not.toMatch(/(?:src|href)="https?:/);
    const errors: string[] = [];
    const console = new VirtualConsole();
    console.on('jsdomError', (error: Error) => errors.push(error.message));
    const { window } = new JSDOM(html, {
      runScripts: 'dangerously',
      virtualConsole: console,
      beforeParse(target: Window) {
        Object.defineProperties(target, {
          matchMedia: { value: () => ({ matches: false }) },
          scrollTo: { value: () => {} },
        });
      },
    });
    try {
      const doc: Document = window.document;
      const select = (query: string) => doc.querySelector<HTMLElement>(query)!;
      const search = doc.querySelector(
        'input[type=search]'
      ) as HTMLInputElement;
      const lookup = (value: string) => {
        search.value = value;
        search.dispatchEvent(new window.Event('input'));
      };
      expect(errors).toEqual([]);
      expect(select('#icon-license').textContent).toBe(license);
      expect(select('#font-license').textContent).toContain(
        'SIL OPEN FONT LICENSE'
      );
      expect(select('#count').textContent).toBe('1–60 of 1,879');
      expect(select('#selected').textContent).toBe('House');
      expect(doc.querySelectorAll('#tiles svg')).toHaveLength(120);
      select('#view button[value=fill]').click();
      expect(doc.querySelectorAll('#tiles svg')).toHaveLength(60);
      expect(doc.querySelectorAll('#tiles [data-original]')).toHaveLength(0);
      select('#tiles button[data-name=pencil-line]').click();
      expect(select('#snippets').textContent).toContain(
        'FilledIcons.pencilLine'
      );
      expect(select('#snippets').textContent).toContain('PencilLineFilled');
      select('.paging button[data-page="1"]').click();
      expect(select('#page').textContent).toBe('Page 2 of 32');
      lookup('loader2');
      expect(select('#selected').textContent).toBe('Loader circle');
      lookup('LucideIcons.home300Dir');
      expect(select('#selected').textContent).toBe('House');
      lookup('ImageUpFilled');
      expect(select('#selected').textContent).toBe('Image up');
      lookup('Home');
      expect(select('#selected').textContent).toBe('House');
      lookup('<img src=invalid>');
      expect(select('#empty').hidden).toBe(false);
      expect(doc.querySelector('img')).toBeNull();
      select('#clear').click();
      select('#scope button[value=kallo]').click();
      expect(select('#count').textContent?.endsWith(String(used.size))).toBe(
        true
      );
      select('#scope button[value=review]').click();
      expect(select('#count').textContent?.endsWith(String(notes.size))).toBe(
        true
      );
      expect(select('#note').hidden).toBe(false);
      expect(errors).toEqual([]);
    } finally {
      window.close();
    }
  });
});
