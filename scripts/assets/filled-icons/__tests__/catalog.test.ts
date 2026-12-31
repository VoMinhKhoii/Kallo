import { icons } from 'lucide-react';
import dynamicIconImports from 'lucide-react/dynamicIconImports.mjs';
import { describe, expect, it } from 'vitest';
import { catalog, license, version } from '../catalog.mjs';
import { names } from '../export/names.mjs';
import { inventory } from '../inventory.mjs';

const all = await catalog();

describe('Lucide source', () => {
  it('distinguishes every canonical module from alternate names', () => {
    expect(version).toBe('1.56.0');
    expect(all).toHaveLength(1879);
    expect(all.map((i) => i.component).sort()).toEqual(
      Object.keys(icons).sort()
    );
    const names = all.flatMap((i) => [i.name, ...i.aliases]);
    expect(names.sort()).toEqual(Object.keys(dynamicIconImports).sort());
    expect(names).toHaveLength(2143);
  });

  it('keeps both license notices', () => {
    expect(license).toContain('2026 Lucide Icons and Contributors');
    expect(license).toContain('The MIT License (MIT)');
    expect(license).toContain('2013-present Cole Bemis');
  });

  it('round-trips every alias and generated name including Flutter weights', () => {
    const resolve = names(all);
    const mismatches = all.filter((icon) =>
      [
        icon.name,
        icon.component + 'Filled',
        'Lucide' + icon.component,
        icon.component + 'Icon',
        ...icon.aliases,
      ].some((id) => resolve(id) !== icon.name)
    );
    expect(mismatches.map((icon) => icon.name)).toEqual([]);
    expect(resolve('LucideIcons.home300Dir')).toBe('house');
    expect(resolve('FilledIcons.importIcon')).toBe('import');
    expect(resolve('not-real')).toBeUndefined();
  });

  it('resolves aliases and mobile weights to real icons', () => {
    const { web, mobile, used, webFilled, mobileFilled } = inventory(all);
    for (const icon of ['house', 'pencil-line', 'apple', 'users']) {
      expect(web.has(icon)).toBe(true);
      expect(mobile.has(icon)).toBe(true);
      expect(webFilled.has(icon)).toBe(true);
      expect(mobileFilled.has(icon)).toBe(true);
    }
    expect(web.has('loader-circle')).toBe(true);
    expect(webFilled.has('loader-circle')).toBe(false);
    expect(mobileFilled.has('loader-circle')).toBe(false);
    expect(used.has('loader-2')).toBe(false);
    expect(used.size).toBeGreaterThanOrEqual(Math.max(web.size, mobile.size));
  });
});
