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
  const filled = '@/components/shared/filled-icons/filled-icons';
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
          if (spec.importKind !== 'type') yield spec.imported.name;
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
    for (const [, name] of code.matchAll(/\bLucideIcons\.(\w+)/g)) yield name;
    for (const [, name] of code.matchAll(/\bFilledIcons\.(\w+)/g)) yield name;
    if (/\bLucideBell\(/.test(code)) yield 'bell';
    if (/\bFilledHeart\(/.test(code)) yield 'heart';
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
    for (const value of values) {
      const name = resolve(value);
      if (!name) throw new Error('Unknown Lucide import ' + value);
      used.add(name);
    }
    return used;
  }
  const web = canonical(webNames());
  const mobile = canonical(mobileNames());
  const notes = review(icons);
  const rows = icons.map((icon) => ({
    name: icon.name,
    aliases: icon.aliases,
    method: recipes.get(icon.name).method,
    react: reactName(icon),
    dart: dartName(icon),
    web: web.has(icon.name),
    mobile: mobile.has(icon.name),
    review: notes.get(icon.name) ?? null,
  }));
  return { web, mobile, used: new Set([...web, ...mobile]), rows, notes };
}
