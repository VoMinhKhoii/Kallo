import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { REPO_ROOT } from './config.mjs';

const BACKTICKED = /`([^`\s]+)`/g;
const NOT_LITERAL = /[*<>{}$|…]|\.\.\.|NNNN/;
const BRACE_SET = /\{([^{},]*,[^{}]*)\}/;
const LOCATION_SUFFIX =
  /(?::L?\d+(?:[-–]L?\d+)?(?::\d+)?|:[A-Za-z_][\w.]*|#[\w-]*)$/;
const TRAILING_PUNCTUATION = /[.,;:)]+$/;
const MOBILE_ROOT = 'apps/mobile-flutter';
const MOBILE_DOCS = [
  `${MOBILE_ROOT}/`,
  'apps/docs/mobile/',
  '.agents/skills/kallo-design/mobile.md',
];

export const ABSENT_ON_PURPOSE = new Map([
  ['lib/data', 'docs say this folder was removed'],
  ['apps/mobile', 'the React Native app the docs say was removed'],
  [`${MOBILE_ROOT}/android/key.properties`, 'a gitignored signing file'],
  ['.claude/worktrees', 'a gitignored folder Claude Code creates'],
]);

function expandBraces(token) {
  const set = BRACE_SET.exec(token);
  if (!set) return [token];
  return set[1]
    .split(',')
    .flatMap((option) => expandBraces(token.replace(set[0], option.trim())));
}

export function repoPathsIn(markdown, roots) {
  const found = [];
  for (const [, token] of markdown.matchAll(BACKTICKED)) {
    for (const expanded of expandBraces(token)) {
      if (NOT_LITERAL.test(expanded)) continue;
      const literal = expanded
        .replace(TRAILING_PUNCTUATION, '')
        .replace(LOCATION_SUFFIX, '')
        .replace(/\/+$/, '');
      if (roots.has(literal.split('/')[0]) && literal.includes('/')) {
        found.push(literal);
      }
    }
  }
  return found;
}

const listFiles = (...flags) =>
  execFileSync('git', ['ls-files', ...flags, '-z'], {
    cwd: REPO_ROOT,
    encoding: 'utf8',
    maxBuffer: 256 * 1024 * 1024,
  })
    .split('\0')
    .filter(Boolean);

let tree;
function repoTree() {
  if (tree) return tree;
  const deleted = new Set(listFiles('--deleted'));
  const paths = new Set(
    listFiles('--cached', '--others', '--exclude-standard').filter(
      (file) => !deleted.has(file)
    )
  );
  for (const file of [...paths]) {
    let folder = path.posix.dirname(file);
    while (folder !== '.' && !paths.has(folder)) {
      paths.add(folder);
      folder = path.posix.dirname(folder);
    }
  }
  const roots = new Set(
    listFiles('--cached')
      .filter((file) => file.includes('/'))
      .map((file) => file.split('/')[0])
  );
  tree = { paths, roots };
  return tree;
}

export function deadPaths(markdown, file, known = repoTree()) {
  const mobile = MOBILE_DOCS.some((prefix) => file.startsWith(prefix));
  return repoPathsIn(markdown, known.roots).filter(
    (literal) =>
      !ABSENT_ON_PURPOSE.has(literal) &&
      !known.paths.has(literal) &&
      !(mobile && known.paths.has(`${MOBILE_ROOT}/${literal}`))
  );
}
