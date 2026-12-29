import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  writeFileSync,
} from 'node:fs';
import { dirname, join } from 'node:path';
import { license, root } from '../catalog.mjs';

export const webRoot = join(root, 'components/shared/filled-icons');
export const mobileRoot = join(
  root,
  'apps/mobile-flutter/lib/shared/widgets/icons'
);

export const reactName = (icon) => icon.component + 'Filled';
export const dartName = (icon) =>
  icon.name === 'import'
    ? 'importIcon'
    : icon.component[0].toLowerCase() + icon.component.slice(1);

function reactSource(icons) {
  const definitions = icons.map(
    (icon) => `export function ${reactName(icon)}(props: Props) {
  return renderFilledIcon(
    props,
    '${icon.d}'
  );
}`
  );
  return `import { type FilledIconProps as Props, renderFilledIcon } from '../render';\n\n${definitions.join('\n\n')}\n`;
}

function dartSource(icons) {
  const definitions = icons.map(
    (icon) => `  static const ${dartName(icon)} = FilledGlyph._(
    '${icon.d}',
  );`
  );
  return `part of 'filled_icon.dart';\n\nabstract final class FilledIcons {\n${definitions.join('\n\n')}\n}\n`;
}

export function runtime(icons) {
  const files = new Map();
  const entry = ["export type { FilledIconProps } from './glyphs/render';"];
  const ranges = ['a-b', 'c', 'd-f', 'g-l', 'm-o', 'p-r', 's', 't-z'];
  const groups = Map.groupBy(icons, (icon) =>
    ranges.find((range) => icon.name[0] <= range.at(-1))
  );
  for (const [initial, group] of groups) {
    const perModule = 28;
    for (let i = 0; i < group.length; i += perModule) {
      const batch = group.slice(i, i + perModule);
      const path = `glyphs/${initial}/${batch[0].name}`;
      files.set(join(webRoot, path + '.ts'), reactSource(batch));
      entry.push(`export * from './${path}';`);
    }
  }
  files.set(join(webRoot, 'filled-icons.ts'), entry.join('\n') + '\n');
  files.set(join(mobileRoot, 'filled_icons.g.dart'), dartSource(icons));
  for (const dir of [webRoot, mobileRoot])
    files.set(join(dir, 'LUCIDE-LICENSE'), license);
  return files;
}

export function syncRuntime(icons, write = false) {
  const files = runtime(icons);
  const output = join(webRoot, 'glyphs');
  if (existsSync(output)) {
    for (const file of readdirSync(output, { recursive: true })) {
      if (file.endsWith('.ts') && !files.has(join(output, file))) {
        throw new Error(
          'Review and remove obsolete generated icon module ' + file
        );
      }
    }
  }
  for (const [file, text] of files) {
    if (existsSync(file) && readFileSync(file, 'utf8') === text) continue;
    if (!write) throw new Error('Regenerate ' + file);
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, text);
  }
}
