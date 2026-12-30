import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { z } from 'zod';
import { designs, draw } from './art/art.mjs';
import { catalog, root, version } from './catalog.mjs';
import { compiled } from './export/compiled.mjs';
import { flutterMap } from './export/flutter-map.mjs';
import { syncRuntime } from './export/runtime.mjs';
import { exportSvg } from './export/svg.mjs';
import { gallery } from './gallery/gallery.mjs';
import { initGeometry } from './geometry/geometry.mjs';
import { inventory } from './inventory.mjs';

const output = join(root, '.cache/filled-icons');
const args = z
  .array(
    z.enum([
      '--write',
      '--check',
      '--svg',
      '--inventory',
      '--gallery',
      '--flutter-map',
    ])
  )
  .min(1)
  .refine(
    (flags) => !flags.includes('--write') || !flags.includes('--check'),
    'Use --write and --check in separate runs'
  )
  .parse(process.argv.slice(2));
const icons = await catalog();
const recipes = designs(icons);
const { web, mobile, webFilled, mobileFilled, used, rows, notes } = inventory(
  icons,
  recipes
);
const methods = Map.groupBy(rows, (row) => row.method);
console.log(
  'lucide-react',
  version,
  icons.length,
  'icons',
  icons.flatMap((i) => i.aliases).length,
  'aliases'
);
console.log(
  'Kallo',
  web.size,
  'web',
  mobile.size,
  'Flutter',
  used.size,
  'unique'
);
console.log(
  'Package usage',
  webFilled.size,
  'web',
  mobileFilled.size,
  'Flutter',
  new Set([...webFilled, ...mobileFilled]).size,
  'unique'
);
for (const [method, group] of methods) console.log(method, group.length);
console.log('Small-size review', notes.size);

let variants;
if (args.includes('--check') || args.includes('--write')) {
  await initGeometry();
  variants = icons.map((icon) => draw(icon, recipes.get(icon.name)));
  syncRuntime(variants, args.includes('--write') ? 'write' : 'check');
}
if (args.includes('--gallery') || args.includes('--svg')) {
  variants ??= await compiled(icons, recipes);
  mkdirSync(output, { recursive: true });
  if (args.includes('--gallery'))
    writeFileSync(
      join(output, 'Kallo-Filled.html'),
      await gallery(variants, rows)
    );
  if (args.includes('--svg')) exportSvg(output, variants);
}
if (args.includes('--flutter-map')) {
  const map = flutterMap(rows);
  mkdirSync(output, { recursive: true });
  writeFileSync(
    join(output, 'flutter-map.json'),
    JSON.stringify(map, null, 2) + '\n'
  );
  console.log('Flutter names', map.mapping.length, 'resolved');
}
if (args.includes('--inventory')) {
  mkdirSync(output, { recursive: true });
  writeFileSync(
    join(output, 'inventory.json'),
    JSON.stringify({ version, icons: rows }, null, 2) + '\n'
  );
}
