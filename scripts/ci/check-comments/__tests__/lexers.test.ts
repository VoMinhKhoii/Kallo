// biome-ignore-all lint/suspicious/noTemplateCurlyInString: fixtures are source text in other languages, not templates
import { describe, expect, it } from 'vitest';

import { commentsInText } from '../scan.mjs';

const texts = (file: string, source: string) =>
  commentsInText(file, source).map((comment: { text: string }) => comment.text);

describe('TypeScript and JavaScript', () => {
  it('finds line and block comments', () => {
    expect(texts('a.ts', 'const a = 1; // one\n/* two */\nlet b;')).toEqual([
      '// one',
      '/* two */',
    ]);
  });

  it('ignores comment markers inside strings, templates and regexes', () => {
    const source = [
      "const url = 'https://kallo.fit';",
      'const doc = "/* not a comment */";',
      'const tpl = `// still text ${value /* real */} more //`;',
      'const re = /\\/\\/[a-z/]+/g;',
      'const half = total / 2; // after division',
    ].join('\n');
    expect(texts('a.ts', source)).toEqual(['/* real */', '// after division']);
  });

  it('reads a regex after a keyword and division after a value', () => {
    const source = 'return /x\\/y/.test(s) ? a / b : c; // end';
    expect(texts('a.ts', source)).toEqual(['// end']);
  });

  it('treats JSX text as text and JSX expression comments as comments', () => {
    const source = [
      'const page = (',
      '  <p title="a // b">',
      '    see https://kallo.fit for more',
      '    {/* real */}',
      '    <a href="/x">next</a>',
      '  </p>',
      '); // after',
    ].join('\n');
    expect(texts('a.tsx', source)).toEqual(['/* real */', '// after']);
  });

  it('keeps comparisons and generics in TSX as code', () => {
    const source = 'const ok = a < b; const m = new Map<string, A>(); // x';
    expect(texts('a.tsx', source)).toEqual(['// x']);
  });

  it('skips a shebang', () => {
    expect(texts('a.mjs', '#!/usr/bin/env node\nrun();')).toEqual([]);
  });
});

describe('directives stay allowed', () => {
  it.each([
    '// biome-ignore lint/suspicious/noExplicitAny: the SDK types it so',
    '// @ts-expect-error the host has no matchMedia',
    '// @vitest-environment jsdom',
    '/// <reference types="vitest" />',
    '/* turbopackIgnore: true */',
    '/* #__PURE__ */',
  ])('%s', (directive) => {
    expect(texts('a.ts', `${directive}\nrun();`)).toEqual([]);
  });

  it('allows Dart analyzer directives but not prose that starts with Ignore', () => {
    const source = [
      '// ignore: invalid_use_of_protected_member',
      "// Ignore: routing to sign-in clears the user's path",
      'void main() {}',
    ].join('\n');
    expect(texts('a.dart', source)).toEqual([
      "// Ignore: routing to sign-in clears the user's path",
    ]);
  });
});

describe('Dart', () => {
  it('handles interpolation, raw and triple-quoted strings', () => {
    const source = [
      "final a = 'x ${b ? '//' : \"/*\"} y'; // one",
      "final r = r'C:\\path // not';",
      "final t = '''",
      '// inside a string',
      "''';",
      '/* outer /* nested */ still outer */',
    ].join('\n');
    expect(texts('a.dart', source)).toEqual([
      '// one',
      '/* outer /* nested */ still outer */',
    ]);
  });
});

describe('Swift and Kotlin', () => {
  it('handles Swift interpolation', () => {
    const source = 'let s = "a \\(f("//")) b" // real';
    expect(texts('a.swift', source)).toEqual(['// real']);
  });

  it('handles Kotlin templates', () => {
    const source = 'val s = "a ${f("//")} b" // real';
    expect(texts('a.kt', source)).toEqual(['// real']);
  });
});

describe('SQL', () => {
  it('skips quoted text and finds nested block comments', () => {
    const source = [
      "select 'it''s -- text', \"col--name\" -- real",
      'from t /* a /* b */ c */;',
      "select E'\\' -- still text';",
    ].join('\n');
    expect(texts('a.sql', source)).toEqual(['-- real', '/* a /* b */ c */']);
  });

  it('finds comments inside function bodies', () => {
    const source =
      'create function f() returns void as $$\n-- body note\nbegin end;\n$$ language plpgsql;';
    expect(texts('a.sql', source)).toEqual(['-- body note']);
  });
});

describe('CSS', () => {
  it('has block comments only', () => {
    const source = 'a { background: url(//cdn/x.png); } /* real */';
    expect(texts('a.css', source)).toEqual(['/* real */']);
  });
});
