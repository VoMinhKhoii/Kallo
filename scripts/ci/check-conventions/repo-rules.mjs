import {
  ADR_DIR,
  BANNED_DEPENDENCIES,
  DART_LAYOUT,
  INSTANT_FALSE,
  MIGRATION_FOLDERS,
  MIGRATIONS_DIR,
  NAME_CLASH_ROOTS,
  SETS_SEARCH_PATH,
  USES_VECTOR_OR_TRGM,
} from './config.mjs';
import { entries, read, walk } from './scan.mjs';

const one = (rule, file) => ({ rule, file, count: 1 });

export const needsSearchPath = (sql) =>
  USES_VECTOR_OR_TRGM.test(sql) && !SETS_SEARCH_PATH.test(sql);

function migrationFindings() {
  const findings = [];
  for (const entry of entries(MIGRATIONS_DIR)) {
    const file = `${MIGRATIONS_DIR}/${entry.name}`;
    if (entry.isDirectory()) {
      if (!MIGRATION_FOLDERS.has(entry.name))
        findings.push(one('migrations-subfolder', file));
    } else if (entry.name.endsWith('.sql') && needsSearchPath(read(file))) {
      findings.push(one('migration-search-path', file));
    }
  }
  return findings;
}

export function unexplainedInstantFalse(sources, adrText) {
  return [...sources]
    .filter(
      ([file, source]) => INSTANT_FALSE.test(source) && !adrText.includes(file)
    )
    .map(([file]) => file);
}

function instantFalseFindings() {
  const sources = new Map();
  for (const file of walk('app')) {
    if (/\.tsx?$/.test(file)) sources.set(file, read(file));
  }
  const adrText = [...walk(ADR_DIR)].map(read).join('\n');
  return unexplainedInstantFalse(sources, adrText).map((file) =>
    one('instant-false-without-adr', file)
  );
}

export function bannedDependencies(manifest) {
  const installed = {
    ...manifest.dependencies,
    ...manifest.devDependencies,
    ...manifest.peerDependencies,
    ...manifest.optionalDependencies,
  };
  return [...BANNED_DEPENDENCIES.keys()].filter((name) => name in installed);
}

function dependencyFindings() {
  const banned = bannedDependencies(JSON.parse(read('package.json')));
  return banned.length === 0
    ? []
    : [
        {
          rule: 'banned-dependency',
          file: 'package.json',
          count: banned.length,
        },
      ];
}

function nameClashFindings() {
  const findings = [];
  const visit = (dir) => {
    const children = entries(dir);
    const folders = new Set(
      children.filter((c) => c.isDirectory()).map((c) => c.name)
    );
    for (const child of children) {
      if (child.isDirectory()) {
        if (!child.name.startsWith('.')) visit(`${dir}/${child.name}`);
      } else if (folders.has(child.name.replace(/\.tsx?$/, ''))) {
        findings.push(one('file-folder-name-clash', `${dir}/${child.name}`));
      }
    }
  };
  for (const root of NAME_CLASH_ROOTS) visit(root);
  return findings;
}

export function isDartBarrel(source) {
  const statements = source
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/^\s*\/\/.*$/gm, '')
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

const looseDartFiles = (dir) =>
  entries(dir)
    .filter((entry) => entry.isFile() && entry.name.endsWith('.dart'))
    .map((entry) => one('dart-loose-file', `${dir}/${entry.name}`));

function dartLayoutFindings() {
  const findings = [];
  for (const banned of DART_LAYOUT.bannedPaths) {
    if (entries(banned).length > 0)
      findings.push(one('dart-banned-folder', banned));
  }
  const visit = (dir) => {
    for (const entry of entries(dir)) {
      const child = `${dir}/${entry.name}`;
      if (entry.isDirectory()) {
        if (DART_LAYOUT.bannedFolders.has(entry.name))
          findings.push(one('dart-banned-folder', child));
        visit(child);
      } else if (entry.name.endsWith('.dart') && isDartBarrel(read(child))) {
        findings.push(one('dart-barrel', child));
      }
    }
  };
  visit(DART_LAYOUT.lib);
  for (const parent of DART_LAYOUT.folderOnlyParents)
    findings.push(...looseDartFiles(parent));
  for (const feature of entries(DART_LAYOUT.features)) {
    if (feature.isDirectory())
      findings.push(
        ...looseDartFiles(`${DART_LAYOUT.features}/${feature.name}`)
      );
  }
  return findings;
}

export function testLayerFolders(directories) {
  return directories.filter((dir) =>
    DART_LAYOUT.layerFolders.has(dir.split('/').at(-1))
  );
}

function folders(dir) {
  return entries(dir)
    .filter((entry) => entry.isDirectory())
    .flatMap((entry) => {
      const child = `${dir}/${entry.name}`;
      return [child, ...folders(child)];
    });
}

function dartTestFindings() {
  const nested = entries(DART_LAYOUT.testFeatures)
    .filter((feature) => feature.isDirectory())
    .flatMap((feature) =>
      folders(`${DART_LAYOUT.testFeatures}/${feature.name}`)
    );
  return testLayerFolders(nested).map((dir) =>
    one('dart-test-layer-folder', dir)
  );
}

export function repoRuleFindings() {
  return [
    ...migrationFindings(),
    ...instantFalseFindings(),
    ...dependencyFindings(),
    ...nameClashFindings(),
    ...dartLayoutFindings(),
    ...dartTestFindings(),
  ];
}
