import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parse } from '@babel/parser';
import { designs } from './art/art.mjs';
import { root } from './catalog.mjs';
import { names } from './export/names.mjs';
import { dartName, reactName } from './export/runtime.mjs';
import { review } from './review.mjs';

function* sources(folder, suffix) {
  for (const entry of readdirSync(folder, { withFileTypes: true })) {
    const file = join(folder, entry.name);
    if (entry.isDirectory() && entry.name !== '__tests__')
      yield* sources(file, suffix);
    if (entry.isFile() && suffix.test(entry.name))
      yield readFileSync(file, 'utf8');
  }
}

function* webNames() {
  const filled = '@kallo/icons';
  for (const area of ['components', 'app', 'lib', 'hooks', 'i18n']) {
    for (const source of sources(join(root, area), /\.tsx?$/)) {
      if (!source.includes('lucide-react') && !source.includes(filled))
        continue;
      const { program } = parse(source, {
        sourceType: 'module',
        plugins: ['typescript', 'jsx'],
      });
      for (const node of program.body) {
        if (node.type !== 'ImportDeclaration' || node.importKind === 'type')
          continue;
        if (!['lucide-react', filled].includes(node.source.value)) continue;
        for (const spec of node.specifiers) {
          if (spec.type !== 'ImportSpecifier')
            throw new Error('Expected a named Lucide import');
          if (spec.importKind !== 'type')
            yield {
              value: spec.imported.name,
              filled: node.source.value === filled,
            };
        }
      }
    }
  }
}

function* mobileNames() {
  for (const source of sources(
    join(root, 'apps/mobile-flutter/lib'),
    /\.dart$/
  )) {
    const code = source.replace(/\/\/.*|\/\*[\s\S]*?\*\//g, '');
    for (const [, family, value] of code.matchAll(
      /\b(LucideIcons|FilledIcons)\.(\w+)/g
    )) {
      yield { value, filled: family === 'FilledIcons' };
    }
    if (/\bLucideBell\(/.test(code)) yield { value: 'bell', filled: false };
  }
}

export function inventory(icons, recipes = designs(icons)) {
  if (
    recipes.size !== icons.length ||
    icons.some((icon) => !recipes.has(icon.name))
  ) {
    throw new Error('Each Lucide module must have exactly one design');
  }
  const resolve = names(icons);
  function canonical(values) {
    const used = new Set();
    const variants = new Set();
    for (const { value, filled } of values) {
      const name = resolve(value);
      if (!name) throw new Error('Unknown Lucide import ' + value);
      used.add(name);
      if (filled) variants.add(name);
    }
    return { used, variants };
  }
  const { used: web, variants: webFilled } = canonical(webNames());
  const { used: mobile, variants: mobileFilled } = canonical(mobileNames());
  const notes = review(icons);
  const rows = icons.map((icon) => ({
    name: icon.name,
    aliases: icon.aliases,
    method: recipes.get(icon.name).method,
    react: reactName(icon),
    dart: dartName(icon),
    web: web.has(icon.name),
    mobile: mobile.has(icon.name),
    webFilled: webFilled.has(icon.name),
    mobileFilled: mobileFilled.has(icon.name),
    review: notes.get(icon.name) ?? null,
  }));
  return {
    web,
    mobile,
    webFilled,
    mobileFilled,
    used: new Set([...web, ...mobile]),
    rows,
    notes,
  };
}
