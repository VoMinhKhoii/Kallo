import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { LINE_RULES, REPO_ROOT } from './config.mjs';

export function entries(rel) {
  try {
    return readdirSync(path.join(REPO_ROOT, rel), { withFileTypes: true });
  } catch {
    return [];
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

const applies = (rule, file) =>
  rule.exts.some((ext) => file.endsWith(ext)) &&
  !(rule.exclude ?? []).some((skip) => file.startsWith(skip));

export function lineRuleFindings(rules = LINE_RULES) {
  const findings = [];
  const roots = [...new Set(rules.flatMap((rule) => rule.roots))];
  for (const root of roots) {
    const rooted = rules.filter((rule) => rule.roots.includes(root));
    for (const file of walk(root)) {
      const active = rooted.filter((rule) => applies(rule, file));
      if (active.length === 0) continue;
      const source = read(file);
      for (const rule of active) {
        const count = matchingLines(source, rule.pattern);
        if (count > 0) findings.push({ rule: rule.id, file, count });
      }
    }
  }
  return findings;
}
