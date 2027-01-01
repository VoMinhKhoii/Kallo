import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { license, root, version } from '../catalog.mjs';
import { original } from '../export/svg.mjs';

const local = (file) => fileURLToPath(new URL(file, import.meta.url));
const read = (file) => readFileSync(local(file), 'utf8');

function fonts() {
  const face = (family, weight, name) => {
    const path = join(
      root,
      'apps/mobile-flutter/assets/google_fonts',
      name + '.ttf'
    );
    return `@font-face{font-family:"${family}";font-weight:${weight};font-display:swap;src:url(data:font/ttf;base64,${readFileSync(path, 'base64')}) format("truetype")}`;
  };
  return [
    face('Be Vietnam Pro', 400, 'BeVietnamPro-Regular'),
    face('Be Vietnam Pro', 600, 'BeVietnamPro-SemiBold'),
    face('Lora', 400, 'Lora-Regular'),
  ].join('\n');
}

export async function gallery(variants, rows) {
  const browser = await Bun.build({
    entrypoints: [local('browser.mjs')],
    target: 'browser',
    minify: true,
  });
  const icons = variants.map((icon, i) => {
    if (icon.name !== rows[i].name)
      throw new Error('Inventory order is out of sync');
    return { ...rows[i], d: icon.d, outline: original(icon) };
  });
  const data = JSON.stringify({
    icons,
    version,
    license,
    fontLicense: read('FONT-LICENSE'),
  });
  const script = await browser.outputs[0].text();
  return read('shell.html')
    .replace('STYLES', () => fonts() + '\n' + read('gallery.css'))
    .replace('PAYLOAD', () => data.replaceAll('<', '\\u003c'))
    .replace('BROWSER', () => script.replaceAll('</script>', '<\\/script>'));
}
