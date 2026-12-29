import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { REPO_ROOT } from './config.mjs';

const MISSING = new Set(['ENOENT', 'ENOTDIR']);
const MOBILE_LIB = 'apps/mobile-flutter/lib';
const MOBILE_FEATURE_TESTS = 'apps/mobile-flutter/test/features';
const MIGRATIONS = 'supabase/migrations';
const MIGRATION_FOLDERS = new Set(['meta']);
const NAME_CLASH_ROOTS = ['components', 'lib', 'hooks'];
const BANNED_DART_FOLDERS = new Set(['controls', 'panels']);
const FOLDER_ONLY = new Set([`${MOBILE_LIB}/shared/widgets`]);
const TEST_LAYER_FOLDERS = new Set([
  'logic',
  'widgets',
  'providers',
  'screens',
]);

function listing(dir) {
  try {
    const entries = readdirSync(path.join(REPO_ROOT, dir), {
      withFileTypes: true,
    });
    return {
      dir,
      files: entries.filter((e) => e.isFile()).map((e) => e.name),
      folders: entries.filter((e) => e.isDirectory()).map((e) => e.name),
    };
  } catch (error) {
    if (MISSING.has(error.code)) return { dir, files: [], folders: [] };
    throw error;
  }
}

function* directories(root, skipDotFolders = false) {
  const here = listing(root);
  yield here;
  for (const folder of here.folders) {
    if (folder === 'node_modules') continue;
    if (skipDotFolders && isHidden(folder)) continue;
    yield* directories(`${root}/${folder}`, skipDotFolders);
  }
}

const isHidden = (folder) =>
  folder === 'node_modules' || folder.startsWith('.');

export function clashingFiles({ files, folders }) {
  const visible = folders.filter((folder) => !isHidden(folder));
  return files.filter(
    (file) =>
      /\.tsx?$/.test(file) && visible.includes(file.replace(/\.tsx?$/, ''))
  );
}

export function isDartBarrel(source) {
  const statements = source
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/\/\/.*$/gm, '')
    .split(';')
    .map((statement) => statement.trim())
    .filter((statement) => statement.length > 0);
  const exports = statements.filter((statement) =>
    /^export\s+['"]/.test(statement)
  );
  const rest = statements.filter(
    (statement) => !/^(?:export\s+['"]|library\b)/.test(statement)
  );
  return exports.length > 0 && rest.length === 0;
}

export const isLooseFileFolder = (dir) =>
  FOLDER_ONLY.has(dir) || path.posix.dirname(dir) === `${MOBILE_LIB}/features`;

export const testLayerFolders = ({ dir, folders }) =>
  folders
    .filter((folder) => TEST_LAYER_FOLDERS.has(folder))
    .map((folder) => `${dir}/${folder}`);

const dartFiles = ({ files }) => files.filter((file) => file.endsWith('.dart'));

export const holdsDart = (here) => dartFiles(here).length > 0;

function nameClashes() {
  return NAME_CLASH_ROOTS.flatMap((root) =>
    [...directories(root, true)].flatMap((here) =>
      clashingFiles(here).map(
        (file) =>
          `${here.dir}/${file} — named like its sibling folder: a name is a file or a folder, never both`
      )
    )
  );
}

function migrationSubfolders() {
  return listing(MIGRATIONS)
    .folders.filter((folder) => !MIGRATION_FOLDERS.has(folder))
    .map(
      (folder) =>
        `${MIGRATIONS}/${folder} — supabase/migrations stays flat: the Supabase CLI reads it non-recursively`
    );
}

function dartLayout() {
  const found = [];
  if ([...directories(`${MOBILE_LIB}/data`)].some(holdsDart)) {
    found.push(
      `${MOBILE_LIB}/data — infrastructure lives in lib/services/, static tables with their consumer`
    );
  }
  for (const here of directories(MOBILE_LIB)) {
    for (const folder of here.folders) {
      if (BANNED_DART_FOLDERS.has(folder)) {
        found.push(
          `${here.dir}/${folder} — widgets live under widgets/, screens under screens/`
        );
      }
    }
    for (const file of dartFiles(here)) {
      const rel = `${here.dir}/${file}`;
      if (isLooseFileFolder(here.dir)) {
        found.push(
          `${rel} — this folder holds sub-concern folders only: move the file into one`
        );
      }
      if (isDartBarrel(readFileSync(path.join(REPO_ROOT, rel), 'utf8'))) {
        found.push(
          `${rel} — Dart barrel (only exports): delete it and import the real files`
        );
      }
    }
  }
  for (const feature of listing(MOBILE_FEATURE_TESTS).folders) {
    for (const here of directories(`${MOBILE_FEATURE_TESTS}/${feature}`)) {
      for (const folder of testLayerFolders(here)) {
        found.push(
          `${folder} — a feature test sits in test/features/<feature>/ or its sub-concern folder: the test tree drops the logic/, widgets/, providers/ and screens/ layers`
        );
      }
    }
  }
  return found;
}

export function layoutFindings() {
  return [...nameClashes(), ...migrationSubfolders(), ...dartLayout()];
}

export function isMisplacedTest(rel) {
  return !rel.includes('/__tests__/') || /(^|\/)\./.test(rel);
}
