import { existsSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

import {
  compareToBaseline,
  rulesAlreadyFrozen,
  tightenedBaseline,
} from '../baseline.mjs';
import { REPO_ROOT } from '../config.mjs';
import { ABSENT_ON_PURPOSE, deadPaths, repoPathsIn } from '../doc-paths.mjs';
import {
  bannedDependencies,
  countFor,
  itemsFor,
  lacksAdr,
  needsSearchPath,
  RULES,
} from '../rules.mjs';
import { applies, findings as scan } from '../scan.mjs';

const hits = (id: string, source: string) => {
  const rule = RULES.find((candidate) => candidate.id === id);
  if (!rule) throw new Error(`no rule ${id}`);
  return countFor(rule, source, 'probe');
};

describe('the rule list', () => {
  it('gives every rule a unique id, a fix and something to scan', () => {
    const ids = RULES.map((rule) => rule.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const rule of RULES) {
      expect(rule.fix.length).toBeGreaterThan(0);
      expect(
        [rule.pattern, rule.count, rule.items].filter(Boolean).length
      ).toBe(1);
      expect((rule.roots ?? rule.files ?? []).length).toBeGreaterThan(0);
    }
  });

  it('scans only paths that exist in this checkout', () => {
    for (const rule of RULES.filter((candidate) => !candidate.optional)) {
      for (const target of [...(rule.roots ?? []), ...(rule.files ?? [])]) {
        expect(existsSync(path.join(REPO_ROOT, target)), target).toBe(true);
      }
    }
  });
});

describe('line rules', () => {
  it.each([
    ["import { a } from '../../lib/a';", 1],
    ["const a = await import('../../a');", 1],
    ["import { a } from '../a';", 0],
    ["import { a } from '@/lib/a';", 0],
    ["const note = 'see ../../docs';", 0],
  ])('deep-relative-import: %s', (source, expected) => {
    expect(hits('deep-relative-import', source)).toBe(expected);
  });

  it.each([
    ["new Intl.DateTimeFormat('en').format(d)", 1],
    ["d.toLocaleDateString('en-GB')", 1],
    ["d.toLocaleString('en-US', { month: 'short' })", 1],
    ['n.toLocaleString()', 1],
    ['n.toLocaleString(undefined)', 1],
    ['n.toLocaleString(locale)', 0],
    ['n.toLocaleString(tag, { maximumFractionDigits: 1 })', 0],
    ['formatDay(regional, date)', 0],
  ])('raw-date-format: %s', (source, expected) => {
    expect(hits('raw-date-format', source)).toBe(expected);
  });

  it.each([
    ["import { Button } from '@/components/ui/button';", 1],
    ["const Sheet = lazy(() => import('@/components/sheet'));", 1],
    ["import { cn } from '@/lib/core/ui/cn';", 0],
  ])('hooks-import-components: %s', (source, expected) => {
    expect(hits('hooks-import-components', source)).toBe(expected);
  });

  it.each([
    ['export const mealKeys = { all: [] };', 1],
    ['export function mealQueryOptions(date: string) {', 1],
    ['export async function loadMeals() {', 1],
    ['export default function Provider() {', 1],
    ['export function user() {', 1],
    ['export class ScanError extends Error {', 1],
    ['export let retries = 0;', 1],
    ['export enum Mode {', 1],
    ['export function useMeals() {', 0],
    ['export const useMeals = () => {};', 0],
    ['export default function useMeals() {', 0],
    ['export type MealKey = string;', 0],
    ['export interface Options {', 0],
    ['const helper = () => {};', 0],
  ])('hooks-export-non-hook: %s', (source, expected) => {
    expect(hits('hooks-export-non-hook', source)).toBe(expected);
  });

  it('hooks-export-non-hook leaves test fixtures alone', () => {
    const rule = RULES.find(
      (candidate) => candidate.id === 'hooks-export-non-hook'
    );
    expect(applies(rule, 'hooks/meals/use-meals.ts')).toBe(true);
    expect(applies(rule, 'hooks/meals/__tests__/fixtures.ts')).toBe(false);
  });

  it.each([
    ["import { GaugeLines } from '@/components/shared/gauge/gauge-lines';", 1],
    ["import { useMeals } from '@/hooks/meals/use-meals';", 1],
    ["const Chart = lazy(() => import('@/components/chart'));", 1],
    ["import { cn } from '@/lib/core/ui/cn';", 0],
    ["import type { Meal } from '@/lib/domain/meals/types';", 0],
  ])('lib-import-ui: %s', (source, expected) => {
    expect(hits('lib-import-ui', source)).toBe(expected);
  });

  it.each([
    ["export const dynamic = 'force-dynamic';", 1],
    ['export const revalidate = 60;', 1],
    ["export const runtime = 'edge';", 1],
    ['export const maxDuration = 60;', 0],
    ['export const instant = false;', 0],
    ['const dynamic = load();', 0],
  ])('route-segment-config: %s', (source, expected) => {
    expect(hits('route-segment-config', source)).toBe(expected);
  });

  it.each([
    ["import { clsx } from 'clsx';", 1],
    ["import { twMerge } from 'tailwind-merge';", 1],
    ["import { cn } from '@/lib/core/ui/cn';", 0],
  ])('class-merge-outside-cn: %s', (source, expected) => {
    expect(hits('class-merge-outside-cn', source)).toBe(expected);
  });

  it.each([
    ['<div className="bg-[#fff8ee] p-2" />', 1],
    ['<div className="text-[#1a1a1a]" />', 1],
    ['<div className="bg-[var(--kallo-cream)]" />', 0],
    ['<div className="w-[42px]" />', 0],
  ])('hardcoded-color-class: %s', (source, expected) => {
    expect(hits('hardcoded-color-class', source)).toBe(expected);
  });

  it.each([
    ["export '../../../shared/logic/macro.dart';", 1],
    ["export 'states/skeleton.dart';", 1],
    ["export 'package:kallo_mobile/shared/widgets/feedback/skeleton.dart';", 1],
    ['export "../feedback/skeleton.dart";', 1],
    ["export 'top_toast_pill.dart';", 0],
    ["export 'top_toast_pill.dart' show TopToastPill;", 0],
    ["import '../models/meal.dart';", 0],
  ])('dart-cross-folder-reexport: %s', (source, expected) => {
    expect(hits('dart-cross-folder-reexport', source)).toBe(expected);
  });
});

describe('needsSearchPath', () => {
  it('flags pgvector or pg_trgm use without a search_path', () => {
    for (const sql of [
      'ALTER TABLE f ADD COLUMN e vector(768);',
      'CREATE INDEX i ON f USING gin (name gin_trgm_ops);',
      'SELECT word_similarity(q, name) FROM f;',
      'ALTER TABLE f ADD COLUMN e halfvec(768);',
      'CREATE INDEX i ON f USING hnsw (e halfvec_cosine_ops);',
    ]) {
      expect(needsSearchPath(sql), sql).toBe(true);
    }
  });

  it('flags a search_path that leaves extensions out', () => {
    expect(
      needsSearchPath(
        "SET search_path = '';\nALTER TABLE f ADD COLUMN e vector(768);"
      )
    ).toBe(true);
    expect(
      needsSearchPath(
        'SET search_path TO public;\nSELECT similarity(a, b) FROM f;'
      )
    ).toBe(true);
  });

  it('does not take a function attribute or its body for the statement', () => {
    expect(
      needsSearchPath(
        [
          'CREATE FUNCTION f() RETURNS int',
          'SECURITY DEFINER SET search_path = public',
          'AS $$ SELECT extensions.unaccent(name) FROM t; $$;',
          'CREATE INDEX i ON t USING gin (name gin_trgm_ops);',
        ].join('\n')
      )
    ).toBe(true);
    expect(
      needsSearchPath(
        [
          'CREATE FUNCTION f(e vector(768)) RETURNS int',
          'SET search_path = public, extensions',
          'AS $$ SELECT 1; $$;',
        ].join('\n')
      )
    ).toBe(true);
  });

  it('reads the statement in its usual spellings', () => {
    for (const statement of [
      'SET search_path TO public, extensions;',
      'set search_path = extensions, public;',
      'SET LOCAL search_path TO "public", "extensions";',
    ]) {
      expect(
        needsSearchPath(`${statement}\nALTER TABLE f ADD COLUMN e vector(768);`)
      ).toBe(false);
    }
  });

  it('passes a migration that uses neither extension', () => {
    expect(needsSearchPath('ALTER TABLE f ADD COLUMN note text;')).toBe(false);
  });
});

describe('lacksAdr', () => {
  const page = 'export const instant = false;\n';

  it('is a blocking page no ADR names', () => {
    expect(lacksAdr(page, 'app/b/page.tsx', 'Blocking: app/a/page.tsx.')).toBe(
      true
    );
  });

  it('passes a page an ADR names, and a page that does not block', () => {
    expect(lacksAdr(page, 'app/a/page.tsx', 'Blocking: app/a/page.tsx.')).toBe(
      false
    );
    expect(
      lacksAdr('export default function Page() {}\n', 'app/c.tsx', '')
    ).toBe(false);
  });
});

describe('bannedDependencies', () => {
  it('finds a banned library in any dependency list', () => {
    expect(
      bannedDependencies({
        dependencies: { motion: '1.0.0', swr: '2.0.0' },
        devDependencies: { prettier: '3.0.0' },
        peerDependencies: { eslint: '9.0.0' },
        optionalDependencies: { pg: '8.0.0' },
      })
    ).toEqual(['pg', 'prettier', 'eslint', 'swr']);
  });

  it('passes the chosen libraries', () => {
    expect(
      bannedDependencies({ dependencies: { motion: '1.0.0', sonner: '2.0.0' } })
    ).toEqual([]);
  });

  it('counts them through the rule', () => {
    expect(
      hits('banned-dependency', JSON.stringify({ dependencies: { swr: '2' } }))
    ).toBe(1);
  });
});

describe('ratchet', () => {
  const findings = [
    { rule: 'img-element', file: 'grew.tsx', count: 3 },
    { rule: 'img-element', file: 'new.tsx', count: 1 },
    { rule: 'img-element', file: 'shrank.tsx', count: 1 },
    { rule: 'route-segment-config', file: 'page.tsx', count: 2 },
  ];
  const frozen = {
    'img-element': { 'grew.tsx': 2, 'shrank.tsx': 4, 'gone.tsx': 1 },
  };

  it('fails a file that grew or is new, and reports one that shrank', () => {
    const { failures, shrunk } = compareToBaseline(findings, frozen);
    expect(failures).toEqual([
      { rule: 'img-element', file: 'grew.tsx', count: 3, allowed: 2 },
      { rule: 'img-element', file: 'new.tsx', count: 1, allowed: 0 },
      { rule: 'route-segment-config', file: 'page.tsx', count: 2, allowed: 0 },
    ]);
    expect(shrunk).toEqual([
      { rule: 'img-element', file: 'shrank.tsx', count: 1, allowed: 4 },
      { rule: 'img-element', file: 'gone.tsx', count: 0, allowed: 1 },
    ]);
  });

  it('only lowers entries when rewritten, and never admits a new one', () => {
    expect(tightenedBaseline(findings, frozen, new Set())).toEqual({
      'img-element': { 'grew.tsx': 2, 'shrank.tsx': 1 },
    });
    expect(tightenedBaseline(findings, {}, new Set())).toEqual({});
  });

  it('refuses to accept a rule that already has entries', () => {
    const accepted = new Set(['img-element', 'route-segment-config']);
    expect(rulesAlreadyFrozen(accepted, frozen)).toEqual(['img-element']);
    expect(rulesAlreadyFrozen(accepted, {})).toEqual([]);
  });

  it('freezes what a newly accepted rule finds, and only that rule', () => {
    expect(
      tightenedBaseline(findings, frozen, new Set(['route-segment-config']))
    ).toEqual({
      'img-element': { 'grew.tsx': 2, 'shrank.tsx': 1 },
      'route-segment-config': { 'page.tsx': 2 },
    });
  });
});

describe('paths named in docs', () => {
  const roots = new Set(['lib', 'docs', 'components', 'app', '.github']);

  it('reads backticked repo paths and nothing else', () => {
    const markdown = [
      'See `lib/ai/pipeline/precise-analysis.ts:42` and `docs/adr/`.',
      'Also `components/logging/feed/{feed-area,feed-cards}.tsx`,',
      '`lib/ai/provider/client.ts:resolveGeminiProvider` and `docs/DATA.md#floors`.',
      'Not paths: `bun run test`, `@/lib/core/ui/cn`, `components/<feature>/`,',
      '`app/api/v1/barcode/image/{code}`, `components/{feature}/panel.tsx`,',
      '`app/**/_components/`, `.github/workflows/cloud-run-*.yml`, `--kallo-text`,',
      '`docs/adr/NNNN-the-decision.md`, `lib`, `unknown/folder/file.ts`.',
    ].join('\n');
    expect(repoPathsIn(markdown, roots)).toEqual([
      'lib/ai/pipeline/precise-analysis.ts',
      'docs/adr',
      'components/logging/feed/feed-area.tsx',
      'components/logging/feed/feed-cards.tsx',
      'lib/ai/provider/client.ts',
      'docs/DATA.md',
    ]);
  });

  const known = {
    roots,
    paths: new Set([
      'lib/ai/pipeline/precise-analysis.ts',
      'apps/mobile-flutter/lib/shell/window',
      'docs/adr/README.md',
    ]),
  };
  const markdown =
    '`lib/ai/pipeline/precise-analysis.ts` `lib/shell/window/` `lib/gone.ts` `docs/adr/README.md` `lib/data/`';

  it('resolves a path against the Flutter app only in a mobile doc', () => {
    expect(deadPaths(markdown, 'apps/mobile-flutter/AGENTS.md', known)).toEqual(
      ['lib/gone.ts']
    );
    expect(deadPaths(markdown, 'docs/ARCHITECTURE.md', known)).toEqual([
      'lib/shell/window',
      'lib/gone.ts',
    ]);
  });

  it('lets a doc name a path that is absent on purpose', () => {
    expect(ABSENT_ON_PURPOSE.has('lib/data')).toBe(true);
    expect(deadPaths('`lib/data/`', 'docs/ARCHITECTURE.md', known)).toEqual([]);
  });

  it('hands a rule with both roots and files every file of both', () => {
    const seen: string[] = [];
    const rule = {
      id: 'probe',
      roots: ['scripts/ci/check-conventions'],
      files: ['package.json'],
      exts: ['.mjs', '.json'],
      fix: 'none',
      items: (_source: string, file: string) => {
        seen.push(file);
        return [];
      },
    };
    scan([rule], countFor, itemsFor);
    expect(seen).toContain('scripts/ci/check-conventions/rules.mjs');
    expect(seen).toContain('package.json');
    expect(seen.some((file) => file.endsWith('.ts'))).toBe(false);
  });

  it('reports what a rule with items found, and nothing for other rules', () => {
    const banned = RULES.find((rule) => rule.id === 'banned-dependency');
    const manifest = JSON.stringify({ dependencies: { swr: '2.0.0' } });
    expect(itemsFor(banned, manifest, 'package.json')).toEqual(['swr']);
    expect(countFor(banned, manifest, 'package.json')).toBe(1);
    const imports = RULES.find((rule) => rule.id === 'deep-relative-import');
    expect(
      itemsFor(imports, "import a from '../../a';", 'lib/x.ts')
    ).toBeNull();
  });
});
