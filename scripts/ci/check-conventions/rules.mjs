import { deadPaths } from './doc-paths.mjs';
import { matchingLines, read, walk } from './scan.mjs';

const WEB = ['app', 'components', 'lib', 'hooks', 'i18n'];
const TS = ['.ts', '.tsx'];
const MOBILE_LIB = 'apps/mobile-flutter/lib';
const ADR_DIR = 'docs/adr';

const USES_VECTOR_OR_TRGM =
  /\b(?:vector|halfvec|sparsevec)\s*\(|\b(?:vector|halfvec|sparsevec)_[a-z0-9]+_ops\b|_trgm_ops\b|\b(?:word_)?similarity\s*\(|<=>/i;
const SCHEMA = String.raw`"?\w+"?`;
const SETS_SEARCH_PATH = new RegExp(
  String.raw`^\s*set\s+(?:session\s+|local\s+)?search_path\s*(?:to|=)\s*(?:${SCHEMA}\s*,\s*)*"?extensions"?(?:\s*,\s*${SCHEMA})*\s*;`,
  'im'
);

export const needsSearchPath = (sql) =>
  USES_VECTOR_OR_TRGM.test(sql) && !SETS_SEARCH_PATH.test(sql);

const INSTANT_FALSE = /^export\s+const\s+instant\s*=\s*false\b/m;

export const lacksAdr = (source, file, adrText) =>
  INSTANT_FALSE.test(source) && !adrText.includes(file);

let adrText;
function allAdrText() {
  if (adrText === undefined) adrText = [...walk(ADR_DIR)].map(read).join('\n');
  return adrText;
}

const BANNED_DEPENDENCIES = new Map([
  ['framer-motion', 'motion'],
  ['prisma', 'Drizzle ORM'],
  ['@prisma/client', 'Drizzle ORM'],
  ['pg', 'postgres.js'],
  ['prettier', 'bun fmt'],
  ['eslint', 'bun lint'],
  ['react-hot-toast', 'sonner'],
  ['swr', 'TanStack Query'],
  ['react-icons', 'lucide-react'],
  ['@heroicons/react', 'lucide-react'],
  ['@radix-ui/react-icons', 'lucide-react'],
  ['@tabler/icons-react', 'lucide-react'],
  ['@phosphor-icons/react', 'lucide-react'],
]);

export function bannedDependencies(manifest) {
  const installed = {
    ...manifest.dependencies,
    ...manifest.devDependencies,
    ...manifest.peerDependencies,
    ...manifest.optionalDependencies,
  };
  return [...BANNED_DEPENDENCIES.keys()].filter((name) => name in installed);
}

const replacements = [...BANNED_DEPENDENCIES]
  .map(([name, replacement]) => `${name} → ${replacement}`)
  .join(', ');

export const RULES = [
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
    id: 'hooks-export-non-hook',
    roots: ['hooks'],
    exts: TS,
    skipTests: true,
    pattern:
      /^export\s+(?:default\s+)?(?:abstract\s+)?(?:async\s+)?(?:function\*?|const|let|var|class|enum)\s+(?!use[A-Z0-9_])/,
    fix: 'hooks/ exports only hooks: move a query key, constant, helper, class or component to lib/ or components/',
  },
  {
    id: 'lib-import-ui',
    roots: ['lib'],
    exts: TS,
    skipTests: true,
    pattern: /(?:\bfrom\s+|\bimport\s*\(\s*)['"]@\/(?:components|hooks)\//,
    fix: 'lib/ imports from neither components/ nor hooks/: move the shared piece down into lib/',
  },
  {
    id: 'raw-date-format',
    roots: WEB,
    exts: TS,
    skipTests: true,
    exclude: ['lib/core/date/zoned.ts', 'components/ui/'],
    pattern:
      /\bIntl\.DateTimeFormat\b|\.toLocale(?:Date|Time)String\(|\.toLocaleString\((?:\)|undefined|[^)]*\{\s*(?:month|day|year|weekday|hour|dateStyle|timeStyle)\b)/,
    fix: 'write dates and times with lib/core/regional/regional.ts, and pass the locale to toLocaleString for a number (ADR 0044)',
  },
  {
    id: 'dart-raw-date-format',
    roots: [MOBILE_LIB],
    optional: true,
    exts: ['.dart'],
    pattern: /\bDateFormat\b/,
    fix: 'write dates and times with context.regional (lib/shared/regional/regional.dart, ADR 0044)',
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
    id: 'instant-false-without-adr',
    roots: ['app'],
    exts: TS,
    count: (source, file) => (lacksAdr(source, file, allAdrText()) ? 1 : 0),
    fix: '`instant = false` needs an ADR in docs/adr/ that names this file and says why blocking is intended',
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
    id: 'migration-search-path',
    roots: ['supabase/migrations'],
    exts: ['.sql'],
    count: (source) => (needsSearchPath(source) ? 1 : 0),
    fix: 'a migration that uses pgvector or pg_trgm starts with `SET search_path TO public, extensions;`',
  },
  {
    id: 'dart-cross-folder-reexport',
    roots: [MOBILE_LIB],
    optional: true,
    exts: ['.dart'],
    pattern: /^export\s+['"][^'"]*\//,
    fix: 'a Dart file re-exports only files in its own folder: import the other module where it is used',
  },
  {
    id: 'doc-dead-path',
    roots: ['docs', 'apps/docs', '.claude/skills', '.agents/skills'],
    files: [
      'AGENTS.md',
      'README.md',
      'REVIEW.md',
      'apps/mobile-flutter/AGENTS.md',
      'lib/ai/AGENTS.md',
      'supabase/migrations/README.md',
    ],
    exts: ['.md'],
    exclude: ['docs/superpowers/', '.claude/skills/_evidence/'],
    items: (source, file) => deadPaths(source, file),
    fix: 'a backticked repo path in this doc does not exist: correct it or drop the mention',
  },
  {
    id: 'banned-dependency',
    files: ['package.json'],
    items: (source) => bannedDependencies(JSON.parse(source)),
    fix: `this library has a chosen replacement here (${replacements}): remove it with \`bun remove\``,
  },
];

export const itemsFor = (rule, source, file) =>
  rule.items ? rule.items(source, file) : null;

export function countFor(rule, source, file) {
  if (rule.items) return rule.items(source, file).length;
  return rule.count
    ? rule.count(source, file)
    : matchingLines(source, rule.pattern);
}
