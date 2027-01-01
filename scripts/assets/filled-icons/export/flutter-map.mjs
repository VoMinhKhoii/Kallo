import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { z } from 'zod';
import { root, version } from '../catalog.mjs';
import { baseName, names } from './names.mjs';

const config = z.object({
  packages: z.array(z.object({ name: z.string(), rootUri: z.string() })),
});
const pubspec = z.object({
  name: z.literal('lucide_icons_flutter'),
  version: z.literal('3.1.14+2'),
});

export function flutterMap(rows) {
  const path = join(root, 'apps/mobile-flutter/.dart_tool/package_config.json');
  const data = config.parse(JSON.parse(readFileSync(path, 'utf8')));
  const pkg = data.packages.find((p) => p.name === 'lucide_icons_flutter');
  if (!pkg)
    throw new Error(
      'Run flutter pub get --enforce-lockfile in apps/mobile-flutter first'
    );
  const folder = fileURLToPath(new URL(pkg.rootUri, pathToFileURL(path)));
  const read = (file) => readFileSync(join(folder, file), 'utf8');
  const installed = pubspec.parse(Bun.YAML.parse(read('pubspec.yaml')));
  const code = read('lib/lucide_icons.dart');
  const props = [...code.matchAll(/static const IconData (\w+) =/g)].map(
    (match) => match[1]
  );
  const members = [...new Set(props.map(baseName))];
  if (members.length !== 1956 || props.length !== 27384)
    throw new Error('Review the Flutter name list');
  const resolve = names(rows);
  const byName = new Map(rows.map((row) => [row.name, row]));
  const mapping = members.map((member) => {
    const row = byName.get(resolve(member));
    if (!row) throw new Error('Unknown Flutter icon ' + member);
    return { lucide: member, canonical: row.name, filled: row.dart };
  });
  return {
    lucideReact: version,
    lucideIconsFlutter: installed.version,
    license: read('LICENSE'),
    constants: props.length,
    mapping,
  };
}
