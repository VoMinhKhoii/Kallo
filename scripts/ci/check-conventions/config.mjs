import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const REPO_ROOT = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '../../..'
);

export const BASELINE_FILE = 'conventions-baseline.json';

const WEB = ['app', 'components', 'lib', 'hooks', 'i18n'];
const TS = ['.ts', '.tsx'];
const MOBILE_LIB = 'apps/mobile-flutter/lib';

export const LINE_RULES = [
  {
    id: 'deep-relative-import',
    roots: WEB,
    exts: TS,
    pattern: /(?:\bfrom|\bimport|\brequire)\s*\(?\s*['"]\.\.\/\.\.\//,
    fix: 'import through the @/ alias instead of ../../',
  },
  {
    id: 'hooks-import-components',
    roots: ['hooks'],
    exts: TS,
    pattern: /(?:\bfrom\s+|\bimport\s*\(\s*)['"]@\/components\//,
    fix: 'hooks/ never imports from components/: move the shared piece to lib/ or pass it in',
  },
  {
    id: 'route-segment-config',
    roots: ['app'],
    exts: TS,
    pattern:
      /^export\s+const\s+(?:dynamic|revalidate|fetchCache|dynamicParams|runtime)\b/,
    fix: 'Cache Components is on, so this export fails `next build`: read request data inside <Suspense>, cache with "use cache" (docs/ARCHITECTURE.md, "Rendering and caching")',
  },
  {
    id: 'deprecated-embedding-model',
    roots: ['app', 'lib', 'hooks', 'scripts'],
    exts: [...TS, '.mjs', '.js'],
    exclude: ['scripts/ci/check-conventions/'],
    pattern: /text-embedding-004/,
    fix: 'text-embedding-004 is deprecated: use gemini-embedding-001 (768 dims)',
  },
  {
    id: 'class-merge-outside-cn',
    roots: WEB,
    exts: TS,
    exclude: ['lib/core/ui/cn.ts'],
    pattern: /\bfrom\s+['"](?:clsx|tailwind-merge)['"]/,
    fix: 'merge classes with cn() from @/lib/core/ui/cn',
  },
  {
    id: 'hardcoded-color-class',
    roots: ['app', 'components'],
    exts: ['.tsx'],
    pattern:
      /\b(?:bg|text|border|fill|stroke|ring|from|to|via|outline|decoration|shadow|accent|caret|divide)-\[#[0-9a-fA-F]{3,8}\]/,
    fix: 'use a theme token (CSS variable) instead of a literal hex colour',
  },
  {
    id: 'img-element',
    roots: ['app', 'components'],
    exts: ['.tsx'],
    pattern: /<img\b/,
    fix: 'use next/image with explicit dimensions',
  },
  {
    id: 'dart-cross-folder-reexport',
    roots: [MOBILE_LIB],
    exts: ['.dart'],
    pattern: /^export\s+['"][^'"]*\//,
    fix: 'a Dart file re-exports only files in its own folder: import the other module where it is used',
  },
];

export const MIGRATIONS_DIR = 'supabase/migrations';
export const MIGRATION_FOLDERS = new Set(['meta']);
export const USES_VECTOR_OR_TRGM =
  /\b(?:vector|halfvec|sparsevec)\s*\(|\b(?:vector|halfvec|sparsevec)_[a-z0-9]+_ops\b|_trgm_ops\b|\b(?:word_)?similarity\s*\(|<=>/i;
const SCHEMA = String.raw`"?\w+"?`;
export const SETS_SEARCH_PATH = new RegExp(
  String.raw`^\s*set\s+(?:session\s+|local\s+)?search_path\s*(?:to|=)\s*(?:${SCHEMA}\s*,\s*)*"?extensions"?(?:\s*,\s*${SCHEMA})*\s*;`,
  'im'
);

export const INSTANT_FALSE = /^export\s+const\s+instant\s*=\s*false\b/m;
export const ADR_DIR = 'docs/adr';

export const BANNED_DEPENDENCIES = new Map([
  ['framer-motion', 'motion'],
  ['prisma', 'Drizzle ORM'],
  ['@prisma/client', 'Drizzle ORM'],
  ['pg', 'postgres.js'],
  ['prettier', 'Biome'],
  ['eslint', 'Biome'],
  ['react-hot-toast', 'sonner'],
  ['swr', 'TanStack Query'],
  ['react-icons', 'lucide-react'],
  ['@heroicons/react', 'lucide-react'],
  ['@radix-ui/react-icons', 'lucide-react'],
  ['@tabler/icons-react', 'lucide-react'],
  ['@phosphor-icons/react', 'lucide-react'],
]);

export const NAME_CLASH_ROOTS = ['components', 'lib', 'hooks'];

export const DART_LAYOUT = {
  lib: MOBILE_LIB,
  bannedFolders: new Set(['controls', 'panels']),
  bannedPaths: [`${MOBILE_LIB}/data`],
  folderOnlyParents: [`${MOBILE_LIB}/shared/widgets`],
  features: `${MOBILE_LIB}/features`,
  testFeatures: 'apps/mobile-flutter/test/features',
  layerFolders: new Set(['logic', 'widgets', 'providers', 'screens']),
};

export const FIXES = {
  'migration-search-path':
    'a migration that uses pgvector or pg_trgm starts with `SET search_path TO public, extensions;`',
  'migrations-subfolder':
    'supabase/migrations stays flat: the Supabase CLI and check-migration-timestamps read it non-recursively',
  'instant-false-without-adr':
    '`instant = false` needs an ADR in docs/adr/ that names this file and says why blocking is intended',
  'banned-dependency':
    'this library has a chosen replacement here (remove it with `bun remove`)',
  'file-folder-name-clash':
    'a name is a file or a folder, never both: @/x resolves to the file and hides the folder',
  'dart-banned-folder':
    'widgets live under widgets/, screens under screens/, infrastructure under lib/services/',
  'dart-loose-file':
    'this folder holds sub-concern folders only: move the file into one',
  'dart-test-layer-folder':
    'a feature test sits in test/features/<feature>/ or in its sub-concern folder: the test tree drops the logic/, widgets/, providers/ and screens/ layers',
  'dart-barrel':
    'a Dart file made only of exports is a barrel: delete it and import the real files',
};
