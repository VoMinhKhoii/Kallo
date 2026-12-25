import { describe, expect, it } from 'vitest';

import { codeShape } from '../same-code.mjs';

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
      '<div>{/* eslint-disable-line a -- keep */ /* old note */}<p>hi</p></div>';
    const after = '<div>{/* eslint-disable-line a -- keep */}<p>hi</p></div>';
    const lost = '<div><p>hi</p></div>';
    expect(codeShape('a.tsx', after)).toBe(codeShape('a.tsx', before));
    expect(codeShape('a.tsx', lost)).not.toBe(codeShape('a.tsx', before));
  });

  it('returns null for a file the lexer cannot read', () => {
    expect(codeShape('a.ts', "const a = 'never closed\n")).toBeNull();
  });
});
