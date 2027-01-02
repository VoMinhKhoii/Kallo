import { mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { license } from '../catalog.mjs';
import { escapeMarkup, standalone } from './markup.mjs';

export function original(icon) {
  return icon.node
    .map(([tag, attrs]) => {
      const props = Object.entries(attrs)
        .filter(([key]) => key !== 'key')
        .map(([key, value]) => `${key}="${escapeMarkup(value)}"`);
      return `<${tag} ${props.join(' ')}/>`;
    })
    .join('');
}

export function exportSvg(folder, icons) {
  const dir = join(folder, 'svg');
  mkdirSync(dir, { recursive: true });
  const names = new Set(icons.map(({ name }) => name + '.svg'));
  for (const file of readdirSync(dir)) {
    if (file.endsWith('.svg') && !names.has(file))
      throw new Error('Review and remove obsolete icon ' + join(dir, file));
  }
  const notice = escapeMarkup(license);
  for (const { name, d } of icons)
    writeFileSync(join(dir, name + '.svg'), standalone(d, notice));
  writeFileSync(join(folder, 'LUCIDE-LICENSE'), license);
}
