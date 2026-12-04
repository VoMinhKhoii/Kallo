// biome-ignore-all lint/suspicious/noTemplateCurlyInString: fixtures are source text in other languages, not templates
import { describe, expect, it } from 'vitest';

import { languageFor } from '../../config.mjs';

const lex = (file: string, source: string) => {
  const language = languageFor(file);
  if (language === null) throw new Error(`no language for ${file}`);
  return language.lex(source);
};
const texts = (file: string, source: string) =>
  lex(file, source).comments.map(
    ({ start, end }: { start: number; end: number }) => source.slice(start, end)
  );

describe('comments in TypeScript and JavaScript', () => {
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

  it('skips a shebang', () => {
    expect(texts('a.mjs', '#!/usr/bin/env node\nrun();')).toEqual([]);
  });
});

describe('a slash after a value is division, elsewhere a regex', () => {
  it('reads JSX and regexes after export default', () => {
    expect(
      texts('a.tsx', 'export default <p>see https://kallo.fit</p>;\n// after')
    ).toEqual(['// after']);
    expect(texts('a.ts', 'export default /[/*]/;\n// after')).toEqual([
      '// after',
    ]);
  });

  it('reads division after a postfix increment', () => {
    expect(texts('a.ts', 'const x = i++ / 2; // after')).toEqual(['// after']);
    expect(
      texts('a.ts', 'const s = `${i++ / 2} items`;\nfunction f() {}\n// after')
    ).toEqual(['// after']);
  });

  it('reads a regex that starts a statement after a block or a condition', () => {
    expect(
      texts('a.ts', 'if (ok) { init(); }\n/[/*]/.test(s); // after')
    ).toEqual(['// after']);
    expect(texts('a.ts', 'if (ok) /"/.test(s); // after')).toEqual([
      '// after',
    ]);
    expect(texts('a.ts', 'const r = (a + b) / 2; // after')).toEqual([
      '// after',
    ]);
  });

  it('reads keywords used as property names as values', () => {
    expect(texts('a.ts', 'const half = config.default / 2; // after')).toEqual([
      '// after',
    ]);
    expect(texts('a.ts', 'const r = builder.if(ok) / 2; // after')).toEqual([
      '// after',
    ]);
  });

  it('reads a regex after a for await header', () => {
    const source =
      'async function f() { for await (const l of ls) /[/*]/.test(l); } // after';
    expect(texts('a.ts', source)).toEqual(['// after']);
  });

  it('reads division after a non-null assertion', () => {
    expect(texts('a.ts', 'const half = value! / 2; // after')).toEqual([
      '// after',
    ]);
    expect(texts('a.ts', 'const r = arr[0]! / total; /* after */')).toEqual([
      '/* after */',
    ]);
    expect(texts('a.ts', 'const ok = a !== b && !c; // after')).toEqual([
      '// after',
    ]);
  });

  it('reads a keyword after a spread as a keyword', () => {
    expect(
      texts(
        'a.ts',
        'async function f(s: string) { return [...await /https?:\\/\\//.exec(s)]; } // after'
      )
    ).toEqual(['// after']);
    expect(
      texts(
        'a.tsx',
        'function* g() { return [...yield <p>https://kallo.fit</p>]; } // after'
      )
    ).toEqual(['// after']);
  });
});

describe('contextual keywords and line breaks', () => {
  it('reads of as a name outside a for header', () => {
    expect(
      texts(
        'a.ts',
        'function share(of: number, t: number) {\n  return of / t; // after\n}'
      )
    ).toEqual(['// after']);
    expect(
      texts('a.ts', 'for (const x of /re/.exec(s) ?? []) run(x); // after')
    ).toEqual(['// after']);
  });

  it('reads a ! that starts a line as a logical not', () => {
    const source = 'const ready = true\n!/https?:\\/\\//.test(url) // after';
    expect(texts('a.ts', source)).toEqual(['// after']);
  });
});

describe('of is a keyword only in a for...of header', () => {
  it.each([
    'if (of / total > 0.5) {\n  run();\n} // after',
    'while (of / total < 1) {\n  of++;\n} // after',
    'for (let i = 0; i < of / total; i++) run(); // after',
    'for (const k of /a/.exec(s) ?? []) run(k); // after',
  ])('reads %j', (source) => {
    expect(lex('a.ts', source).lostTrack).toBeNull();
    expect(texts('a.ts', source)).toEqual(['// after']);
  });
});
