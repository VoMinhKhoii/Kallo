import { describe, expect, it } from 'vitest';

import { compareToBaseline, tightenedBaseline } from '../baseline.mjs';
import { codeShape } from '../same-code.mjs';
import { commentLineCount, commentsInText } from '../scan.mjs';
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
  const comments = commentsInText('a.ts', source);

  it('counts each line holding a comment once', () => {
    expect(commentLineCount(comments)).toBe(5);
  });

  it('counts only lines that would disappear as removable', () => {
    expect(removableLines(comments)).toBe(3);
  });
});

describe('codeShape', () => {
  const before = [
    'export const view = (',
    '  <div>',
    '    {/* heading */}',
    '    <h1>{title}</h1>',
    '  </div>',
    ');',
    'const point = {',
    '  x: 1, // across',
    '  y: 2,',
    '};',
  ].join('\n');

  it('matches once comments are gone and the layout reflowed', () => {
    const after = [
      'export const view = (',
      '  <div>',
      '    <h1>{title}</h1>',
      '  </div>',
      ');',
      'const point = { x: 1, y: 2 };',
    ].join('\n');
    expect(codeShape('a.tsx', after)).toBe(codeShape('a.tsx', before));
  });

  it('treats a separator dropped before a closing bracket as layout', () => {
    const multiline = 'f({\n  a,\n}: {\n  a: A;\n}) {}';
    expect(codeShape('a.ts', 'f({ a }: { a: A }) {}')).toBe(
      codeShape('a.ts', multiline)
    );
  });

  it('differs when a purge removes real braces or edits a string', () => {
    expect(codeShape('a.ts', 'reset();')).not.toBe(
      codeShape('a.ts', 'reset({ /* defaults */ });')
    );
    expect(codeShape('a.ts', "f('helloworld');")).not.toBe(
      codeShape('a.ts', "f('hello world');")
    );
  });

  it('ignores the gap a leading comment leaves', () => {
    expect(codeShape('a.ts', '// head\nimport x from "x";')).toBe(
      codeShape('a.ts', 'import x from "x";')
    );
  });

  it('differs when a token changed', () => {
    const after = before.replace('y: 2', 'y: 3');
    expect(codeShape('a.tsx', after)).not.toBe(codeShape('a.tsx', before));
  });
});

describe('codeShape with directives and unreadable files', () => {
  it('keeps a JSX container that still holds a directive', () => {
    const before =
      '<div>{/* biome-ignore lint/a: keep */ /* old note */}<p>hi</p></div>';
    const after = '<div>{/* biome-ignore lint/a: keep */}<p>hi</p></div>';
    const lost = '<div><p>hi</p></div>';
    expect(codeShape('a.tsx', after)).toBe(codeShape('a.tsx', before));
    expect(codeShape('a.tsx', lost)).not.toBe(codeShape('a.tsx', before));
  });

  it('returns null for a file the lexer cannot read', () => {
    expect(codeShape('a.ts', "const a = 'never closed\n")).toBeNull();
  });
});
