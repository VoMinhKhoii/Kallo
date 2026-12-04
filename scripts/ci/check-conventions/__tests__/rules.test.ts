import { describe, expect, it } from 'vitest';

import {
  compareToBaseline,
  firstBaseline,
  tightenedBaseline,
} from '../baseline.mjs';
import { LINE_RULES } from '../config.mjs';
import {
  bannedDependencies,
  isDartBarrel,
  needsSearchPath,
  testLayerFolders,
  unexplainedInstantFalse,
} from '../repo-rules.mjs';
import { matchingLines } from '../scan.mjs';

const hits = (id: string, source: string) => {
  const rule = LINE_RULES.find((candidate) => candidate.id === id);
  if (!rule) throw new Error(`no rule ${id}`);
  return matchingLines(source, rule.pattern);
};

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
    ["import { Button } from '@/components/ui/button';", 1],
    ["const Sheet = lazy(() => import('@/components/sheet'));", 1],
    ["import { cn } from '@/lib/core/ui/cn';", 0],
  ])('hooks-import-components: %s', (source, expected) => {
    expect(hits('hooks-import-components', source)).toBe(expected);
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
    expect(needsSearchPath('ALTER TABLE f ADD COLUMN e vector(768);')).toBe(
      true
    );
    expect(
      needsSearchPath('CREATE INDEX i ON f USING gin (name gin_trgm_ops);')
    ).toBe(true);
    expect(needsSearchPath('SELECT word_similarity(q, name) FROM f;')).toBe(
      true
    );
    expect(needsSearchPath('ALTER TABLE f ADD COLUMN e halfvec(768);')).toBe(
      true
    );
    expect(
      needsSearchPath('CREATE INDEX i ON f USING hnsw (e halfvec_cosine_ops);')
    ).toBe(true);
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

  it('passes a migration that sets it, or uses neither extension', () => {
    expect(
      needsSearchPath(
        'SET search_path TO public, extensions;\nALTER TABLE f ADD COLUMN e vector(768);'
      )
    ).toBe(false);
    expect(needsSearchPath('ALTER TABLE f ADD COLUMN note text;')).toBe(false);
  });
});

describe('unexplainedInstantFalse', () => {
  const sources = new Map([
    ['app/a/page.tsx', 'export const instant = false;\n'],
    ['app/b/page.tsx', 'export const instant = false;\n'],
    ['app/c/page.tsx', 'export default function Page() {}\n'],
  ]);

  it('lists the pages no ADR names', () => {
    expect(
      unexplainedInstantFalse(
        sources,
        'Blocking is intended in app/a/page.tsx.'
      )
    ).toEqual(['app/b/page.tsx']);
  });
});

describe('bannedDependencies', () => {
  it('finds a banned library in either dependency list', () => {
    expect(
      bannedDependencies({
        dependencies: { motion: '1.0.0', swr: '2.0.0' },
        devDependencies: { prettier: '3.0.0' },
      })
    ).toEqual(['prettier', 'swr']);
  });

  it('reads peer and optional dependencies too', () => {
    expect(
      bannedDependencies({
        peerDependencies: { eslint: '9.0.0' },
        optionalDependencies: { pg: '8.0.0' },
      })
    ).toEqual(['pg', 'eslint']);
  });

  it('passes the chosen libraries', () => {
    expect(
      bannedDependencies({ dependencies: { motion: '1.0.0', sonner: '2.0.0' } })
    ).toEqual([]);
  });
});

describe('isDartBarrel', () => {
  it('is a file made only of exports', () => {
    expect(isDartBarrel("export 'a.dart';\nexport 'b.dart' show B;\n")).toBe(
      true
    );
  });

  it('reads an export wrapped over two lines, double quotes and a library line', () => {
    expect(
      isDartBarrel(
        'library;\n\nexport \'a.dart\'\n    show A, B;\nexport "b.dart";\n'
      )
    ).toBe(true);
  });

  it('reads past a comment after an export', () => {
    expect(
      isDartBarrel(
        "export 'a.dart'; // ignore: directives_ordering\nexport 'b.dart';\n"
      )
    ).toBe(true);
  });

  it('is not a module that also declares something, or an empty file', () => {
    expect(isDartBarrel("export 'a.dart';\nclass Toast {}\n")).toBe(false);
    expect(isDartBarrel('\n')).toBe(false);
  });
});

describe('testLayerFolders', () => {
  it('flags a layer folder inside a feature test folder, at any depth', () => {
    expect(
      testLayerFolders([
        'apps/mobile-flutter/test/features/nutrition/logic',
        'apps/mobile-flutter/test/features/nutrition/charts',
        'apps/mobile-flutter/test/features/logging/feed/widgets',
        'apps/mobile-flutter/test/features/logging/feed',
      ])
    ).toEqual([
      'apps/mobile-flutter/test/features/nutrition/logic',
      'apps/mobile-flutter/test/features/logging/feed/widgets',
    ]);
  });
});

describe('ratchet', () => {
  const findings = [
    { rule: 'img-element', file: 'grew.tsx', count: 3 },
    { rule: 'img-element', file: 'new.tsx', count: 1 },
    { rule: 'img-element', file: 'shrank.tsx', count: 1 },
  ];
  const frozen = {
    'img-element': { 'grew.tsx': 2, 'shrank.tsx': 4, 'gone.tsx': 1 },
  };

  it('fails a file that grew or is new, and reports one that shrank', () => {
    const { failures, shrunk } = compareToBaseline(findings, frozen);
    expect(failures).toEqual([
      { rule: 'img-element', file: 'grew.tsx', count: 3, allowed: 2 },
      { rule: 'img-element', file: 'new.tsx', count: 1, allowed: 0 },
    ]);
    expect(shrunk).toEqual([
      { rule: 'img-element', file: 'shrank.tsx', count: 1, allowed: 4 },
      { rule: 'img-element', file: 'gone.tsx', count: 0, allowed: 1 },
    ]);
  });

  it('only lowers entries when rewritten, and never admits a new file', () => {
    expect(tightenedBaseline(findings, frozen)).toEqual({
      'img-element': { 'grew.tsx': 2, 'shrank.tsx': 1 },
    });
  });

  it('freezes every finding the first time', () => {
    expect(firstBaseline(findings)).toEqual({
      'img-element': { 'grew.tsx': 3, 'new.tsx': 1, 'shrank.tsx': 1 },
    });
  });
});
