import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { REPO_ROOT } from './config.mjs';

const MISSING = new Set(['ENOENT', 'ENOTDIR']);

export function entries(rel) {
  try {
    return readdirSync(path.join(REPO_ROOT, rel), { withFileTypes: true });
  } catch (error) {
    if (MISSING.has(error.code)) return [];
    throw error;
  }
}

export function* walk(rel) {
  for (const entry of entries(rel)) {
    const child = `${rel}/${entry.name}`;
    if (entry.isDirectory()) {
      if (entry.name === 'node_modules' || entry.name.startsWith('.')) continue;
      yield* walk(child);
    } else if (entry.isFile()) {
      yield child;
    }
  }
}

export const read = (rel) => readFileSync(path.join(REPO_ROOT, rel), 'utf8');

export function matchingLines(source, pattern) {
  return source.split('\n').filter((line) => pattern.test(line)).length;
}

export const applies = (rule, file) =>
  (rule.exts ?? ['']).some((ext) => file.endsWith(ext)) &&
  !(rule.exclude ?? []).some((skip) => file.startsWith(skip)) &&
  !(rule.skipTests && file.includes('/__tests__/'));

export function findings(rules, countFor, itemsFor = () => null) {
  const found = [];
  const record = (active, file) => {
    if (active.length === 0) return;
    const source = read(file);
    for (const rule of active) {
      const items = itemsFor(rule, source, file);
      const count = items ? items.length : countFor(rule, source, file);
      if (count > 0) found.push({ rule: rule.id, file, count, items });
    }
  };
  const roots = [...new Set(rules.flatMap((rule) => rule.roots ?? []))];
  for (const root of roots) {
    const rooted = rules.filter((rule) => rule.roots?.includes(root));
    for (const file of walk(root)) {
      record(
        rooted.filter((rule) => applies(rule, file)),
        file
      );
    }
  }
  const named = [...new Set(rules.flatMap((rule) => rule.files ?? []))];
  for (const file of named) {
    record(
      rules.filter((rule) => rule.files?.includes(file)),
      file
    );
  }
  return found;
}
