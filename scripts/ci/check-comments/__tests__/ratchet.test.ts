import { describe, expect, it } from 'vitest';

import {
  compareToBaseline,
  lineCounts,
  tightenedBaseline,
} from '../baseline.mjs';
import { commentLineCount, counted, readComments } from '../scan.mjs';
import { removableLines } from '../stats.mjs';

describe('compareToBaseline', () => {
  it('fails a file that grew or is new, and reports one that shrank', () => {
    const current = new Map([
      ['grew.ts', 5],
      ['new.ts', 1],
      ['shrank.ts', 2],
      ['same.ts', 3],
    ]);
    const frozen = { 'grew.ts': 4, 'shrank.ts': 6, 'same.ts': 3, 'gone.ts': 2 };
    const { failures, shrunk } = compareToBaseline(current, frozen);
    expect(failures).toEqual([
      { file: 'grew.ts', lines: 5, allowed: 4 },
      { file: 'new.ts', lines: 1, allowed: 0 },
    ]);
    expect(shrunk).toEqual([
      { file: 'shrank.ts', lines: 2, allowed: 6 },
      { file: 'gone.ts', lines: 0, allowed: 2 },
    ]);
  });
});

describe('tightenedBaseline', () => {
  const current = new Map([
    ['grew.ts', 5],
    ['moved/new.ts', 3],
    ['shrank.ts', 2],
  ]);
  const frozen = { 'grew.ts': 4, 'shrank.ts': 6, 'gone.ts': 2 };

  it('only ever lowers entries and drops files with none left', () => {
    expect(tightenedBaseline(current, frozen, new Set())).toEqual({
      'grew.ts': 4,
      'shrank.ts': 2,
    });
  });

  it('freezes an accepted file at its current count', () => {
    expect(
      tightenedBaseline(current, frozen, new Set(['moved/new.ts']))
    ).toEqual({ 'grew.ts': 4, 'moved/new.ts': 3, 'shrank.ts': 2 });
  });
});

describe('line counting', () => {
  const source = [
    'const a = 1; // trailing',
    '/**',
    ' * block',
    ' */',
    'const b = 2; /* x */ /* y */',
  ].join('\n');
  const comments = counted(readComments('a.ts', source).comments);

  it('counts each line holding a comment once', () => {
    expect(commentLineCount(comments)).toBe(5);
  });

  it('counts only lines that would disappear as removable', () => {
    expect(removableLines(comments)).toBe(3);
  });
});

describe('lineCounts', () => {
  it('keeps the frozen count for a file the check could not read', () => {
    const scanned = new Map([
      ['read.ts', { lines: 2, lostTrack: null }],
      ['lost.ts', { lines: 9, lostTrack: { line: 3, reason: 'x' } }],
      ['new-lost.ts', { lines: 4, lostTrack: { line: 1, reason: 'x' } }],
    ]);
    expect(lineCounts(scanned, { 'lost.ts': 5 })).toEqual(
      new Map([
        ['read.ts', 2],
        ['lost.ts', 5],
        ['new-lost.ts', 0],
      ])
    );
  });
});
