import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  writeFileSync,
} from 'node:fs';
import { dirname, join } from 'node:path';
import { license, root } from '../catalog.mjs';
import { buildFont, codePoint, fontInput } from './font.mjs';

export const packageRoot = join(root, 'packages/kallo-icons');
export const webRoot = join(packageRoot, 'react');
export const fontPath = join(packageRoot, 'assets/KalloFilled.ttf');
const notices =
  'Kallo Filled\n\n' +
  readFileSync(join(root, 'LICENSE'), 'utf8') +
  '\nLucide and Feather\n\n' +
  license;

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
  const definitions = icons.map((icon, i) => {
    const start = `  static const ${dartName(icon)} = IconData(`;
    const fields = [
      `0x${codePoint(i).toString(16)}`,
      'fontFamily: _family',
      'fontPackage: _package',
    ];
    const line = start + fields.join(', ') + ');';
    return line.length <= 80
      ? line
      : start + '\n    ' + fields.join(',\n    ') + ',\n  );';
  });
  return `import 'package:flutter/widgets.dart';

@staticIconProvider
abstract final class FilledIcons {
  static const _family = 'KalloFilled';
  static const _package = 'kallo_icons';

${definitions.join('\n')}\n}\n`;
}

export function runtime(icons) {
  const files = new Map();
  const entry = [
    "export type { FilledIcon, FilledIconProps } from './glyphs/render';",
  ];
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
  files.set(join(packageRoot, 'lib/kallo_icons.dart'), dartSource(icons));
  files.set(join(packageRoot, 'LICENSE'), notices);
  files.set(join(root, 'public/licenses/kallo-icons.txt'), notices);
  return files;
}

export function syncRuntime(icons, command = 'read') {
  const write = command === 'write';
  const files = runtime(icons);
  const input = fontInput(icons, notices);
  if (command !== 'read') {
    files.set(fontPath, buildFont(input));
  } else if (!readFileSync(fontPath).includes(input.id)) {
    throw new Error('Regenerate KalloFilled.ttf from the current artwork');
  }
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
    if (existsSync(file) && readFileSync(file).equals(Buffer.from(text)))
      continue;
    if (!write) throw new Error('Regenerate ' + file);
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, text);
  }
}
