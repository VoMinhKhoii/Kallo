import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { parseExpression } from '@babel/parser';
import type { Node } from '@babel/types';
import { describe, expect, it } from 'vitest';

const NOT_OURS =
  /^(\.agents\/skills|apps\/mobile-flutter|supabase\/migrations\/meta)\//;

function repeatedKeys(node: Node | null): string[] {
  if (node?.type === 'ArrayExpression')
    return node.elements.flatMap(repeatedKeys);
  if (node?.type !== 'ObjectExpression') return [];
  const seen = new Set<string>();
  return node.properties.flatMap((property) => {
    if (property.type !== 'ObjectProperty') return [];
    if (property.key.type !== 'StringLiteral') return [];
    const key = property.key.value;
    const repeated = seen.has(key) ? [key] : [];
    seen.add(key);
    return [...repeated, ...repeatedKeys(property.value)];
  });
}

describe('JSON files', () => {
  it('finds a repeated key inside objects and arrays', () => {
    const source = '{"a":[{"b":1,"b":2}],"c":1,"c":2}';
    expect(repeatedKeys(parseExpression(source))).toEqual(['b', 'c']);
  });

  it('define each key once, since JSON.parse keeps only the last', () => {
    const files = execFileSync('git', ['ls-files', '-z', '*.json', '*.jsonc'], {
      encoding: 'utf8',
    })
      .split('\0')
      .filter((file) => file !== '' && !NOT_OURS.test(file));
    expect(files).toContain('messages/en/errors.json');
    expect(files).toContain('apps/kallo-proxy/wrangler.jsonc');
    const repeats = files.flatMap((file) =>
      repeatedKeys(parseExpression(readFileSync(file, 'utf8'))).map(
        (key) => `${file}: ${key}`
      )
    );
    expect(repeats).toEqual([]);
  });
});
