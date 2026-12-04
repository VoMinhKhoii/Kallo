import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { REPO_ROOT } from './config.mjs';

const TOP_LEVEL = [
  'app',
  'components',
  'lib',
  'hooks',
  'scripts',
  'docs',
  'apps',
  'supabase',
  'messages',
  'e2e',
  'i18n',
  '.github',
  '.claude',
  '.agents',
];
const BACKTICKED = /`([^`\s]+)`/g;
const NOT_LITERAL = /[*<>{}$|…]|\.\.\./;
const BRACE_SET = /\{([^{},]*,[^{}]*)\}/;
const LOCATION_SUFFIX =
  /(?::L?\d+(?:[-–]L?\d+)?(?::\d+)?|:[A-Za-z_][\w.]*|#[\w-]*)$/;
const TRAILING_PUNCTUATION = /[.,;:)]+$/;
const MODULE_EXTENSIONS = ['', '.ts', '.tsx', '.mjs', '.js', '.dart'];
const MOBILE_ROOT = 'apps/mobile-flutter';

function expandBraces(token) {
  const set = BRACE_SET.exec(token);
  if (!set) return [token];
  return set[1]
    .split(',')
    .flatMap((option) => expandBraces(token.replace(set[0], option.trim())));
}

export function repoPathsIn(markdown) {
  const found = [];
  for (const [, token] of markdown.matchAll(BACKTICKED)) {
    for (const expanded of expandBraces(token)) {
      if (NOT_LITERAL.test(expanded)) continue;
      const literal = expanded
        .replace(TRAILING_PUNCTUATION, '')
        .replace(LOCATION_SUFFIX, '')
        .replace(/\/+$/, '');
      if (TOP_LEVEL.some((root) => literal.startsWith(`${root}/`))) {
        found.push(literal);
      }
    }
  }
  return found;
}

let known;
function knownPaths() {
  if (known) return known;
  const files = execFileSync(
    'git',
    ['ls-files', '--cached', '--others', '--exclude-standard', '-z'],
    { cwd: REPO_ROOT, encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 }
  )
    .split('\0')
    .filter(Boolean);
  known = new Set(files);
  for (const file of files) {
    let folder = path.posix.dirname(file);
    while (folder !== '.' && !known.has(folder)) {
      known.add(folder);
      folder = path.posix.dirname(folder);
    }
  }
  return known;
}

export function deadPaths(
  markdown,
  file,
  exists = (candidate) => knownPaths().has(candidate)
) {
  const bases = ['', `${MOBILE_ROOT}/`, `${path.posix.dirname(file)}/`];
  return repoPathsIn(markdown).filter(
    (literal) =>
      !bases.some((base) =>
        MODULE_EXTENSIONS.some((extension) =>
          exists(path.posix.normalize(`${base}${literal}${extension}`))
        )
      )
  );
}
