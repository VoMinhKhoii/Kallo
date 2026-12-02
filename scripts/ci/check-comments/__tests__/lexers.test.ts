// biome-ignore-all lint/suspicious/noTemplateCurlyInString: fixtures are source text in other languages, not templates
import { describe, expect, it } from 'vitest';

import { commentsInText, readComments } from '../scan.mjs';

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

describe('TypeScript syntax the repo does not use yet', () => {
  it.each([
    ['a generic arrow', 'const identity = <T,>(x: T) => x;'],
    ['a constrained generic', 'const f = <T extends object>(x: T) => x;'],
    ['a generic function type', 'type Mapper = <T>(x: T) => T;'],
    ['a generic JSX element', 'const view = <List<Item> items={items} />;'],
  ])('keeps lexing after %s in TSX', (_name, line) => {
    expect(texts('a.tsx', `${line}\n// after\nconst y = 1;`)).toEqual([
      '// after',
    ]);
  });

  it('still reads JSX whose text starts with a parenthesis', () => {
    expect(texts('a.tsx', 'const a = <span>(beta)</span>; // after')).toEqual([
      '// after',
    ]);
  });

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
});

describe('C-family edge cases', () => {
  it('closes a CSS comment that ends in /*/', () => {
    expect(
      texts('a.css', '/* http://example.com/*/\nbody { color: red; } /* two */')
    ).toEqual(['/* http://example.com/*/', '/* two */']);
  });

  it('treats Kotlin triple-quoted strings as raw', () => {
    expect(texts('a.kt', 'val re = """\\d+\\"""\n// after')).toEqual([
      '// after',
    ]);
    expect(texts('a.kt', 'val s = """say "hi""""; // after')).toEqual([
      '// after',
    ]);
  });

  it('honours Swift extended string delimiters', () => {
    expect(texts('a.swift', 'let s = #"say "hi // not"# // after')).toEqual([
      '// after',
    ]);
    expect(texts('a.swift', 'let re = #"foo\\"# // after')).toEqual([
      '// after',
    ]);
  });
});

describe('SQL dollar quoting and Drizzle markers', () => {
  it('reads a dollar-quoted literal as a string', () => {
    expect(texts('a.sql', "select $$it's ready$$; -- after")).toEqual([
      '-- after',
    ]);
    expect(texts('a.sql', 'select $m$-- not a comment$m$; -- after')).toEqual([
      '-- after',
    ]);
  });

  it('still reads comments inside DO and function bodies', () => {
    const source =
      "DO $$ BEGIN\n-- inside\nPERFORM cron.schedule('x', $c$SELECT f();$c$);\nEND $$; -- after";
    expect(texts('a.sql', source)).toEqual(['-- inside', '-- after']);
  });

  it('allows the statement breakpoints drizzle-kit writes', () => {
    const source =
      'ALTER TABLE t ADD c int;--> statement-breakpoint\nCREATE INDEX i ON t (c);';
    expect(texts('a.sql', source)).toEqual([]);
  });
});

describe('round-two syntax', () => {
  it.each([
    [
      'a generic function type beside a T-named component',
      'type Mapper = <T>(x: T) => T;\n// after\nexport const View = () => <Tooltip>hi</Tooltip>;',
    ],
    ['a const type parameter', 'const id = <const T,>(x: T) => x;\n// after'],
    [
      'a space before the parameters',
      'type Mapper = <T> (x: T) => T;\n// after',
    ],
    [
      'an arrow inside type arguments',
      'const view = <List<(item: Item) => void> items={items} />;\n// after',
    ],
  ])('keeps lexing after %s in TSX', (_name, source) => {
    expect(texts('a.tsx', source)).toEqual(['// after']);
  });

  it('reads a boolean prop named extends as JSX', () => {
    expect(texts('a.tsx', 'const a = <Comp extends />; // after')).toEqual([
      '// after',
    ]);
    expect(
      texts('a.tsx', 'const a = <Comp extends>see https://kallo.fit</Comp>;')
    ).toEqual([]);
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

  it('reads Swift escapes and interpolation in extended delimiters', () => {
    expect(
      texts('a.swift', 'let s = #"contains \\#"# inside"# // after')
    ).toEqual(['// after']);
    expect(
      texts('a.swift', 'let s = #"key=\\#(dict["#"] ?? "") // not"# // after')
    ).toEqual(['// after']);
    expect(texts('a.swift', 'let s = #"hi \\#(/* real */ name)"#')).toEqual([
      '/* real */',
    ]);
  });

  it('closes a body tag that follows a word, and opens DO LANGUAGE bodies', () => {
    const closed = [
      'CREATE FUNCTION one() RETURNS int AS $$SELECT 1$$ LANGUAGE sql;',
      'INSERT INTO notes(body) VALUES ($$',
      '-- literal, not a comment',
      '$$);',
      '-- after',
    ].join('\n');
    expect(texts('a.sql', closed)).toEqual(['-- after']);
    expect(
      texts('a.sql', 'DO LANGUAGE plpgsql $$\nBEGIN\n-- inside\nEND $$;')
    ).toEqual(['-- inside']);
    expect(
      texts(
        'a.sql',
        'CREATE FUNCTION f() RETURNS void AS /* note */ $$\nBEGIN\n-- inside\nEND $$ LANGUAGE plpgsql;'
      )
    ).toEqual(['/* note */', '-- inside']);
  });
});

describe('losing track', () => {
  it.each([
    ['a.ts', "const a = 'never closed\nconst b = 1;"],
    ['a.ts', 'const a = 1; /* never closed'],
    ['a.ts', 'const r = x / 2\nconst s = /never closed\n'],
    ['a.tsx', 'const a = <div>never closed;'],
    ['a.ts', 'const t = `never closed'],
    ['a.dart', "final a = 'never closed\nfinal b = 1;"],
    ['a.sql', "select 'never closed"],
    ['a.sql', 'select $q$never closed'],
    ['a.sql', 'DO $$ BEGIN PERFORM 1;'],
  ])('reports %s ending in an impossible state', (file, source) => {
    expect(readComments(file, source).lostTrack).not.toBeNull();
  });

  it('reports nothing for code it reads', () => {
    expect(
      readComments('a.tsx', 'const a = <p>hi</p>; // note').lostTrack
    ).toBeNull();
  });
});

describe('round-three syntax', () => {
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

  it('tells a generic signature from an element of the same name', () => {
    expect(
      texts(
        'a.tsx',
        'type Handler = <Item>(item: Item) => void;\nexport const View = () => <Item>hi</Item>;\n// after'
      )
    ).toEqual(['// after']);
    expect(
      texts(
        'a.tsx',
        'type Handler = <Item>(item: Item) => void;\n// renders </Item>'
      )
    ).toEqual(['// renders </Item>']);
    expect(texts('a.tsx', 'const a = <b>(note)</b>; // after')).toEqual([
      '// after',
    ]);
  });

  it('reads templates and escaped quotes inside JSX type arguments', () => {
    expect(
      texts('a.tsx', 'const el = <Link<`https://${string}`> />;\n// after')
    ).toEqual(['// after']);
    expect(
      texts('a.tsx', "const el = <Comp<'a\\'b' | /* inside */ 'c\\'d'> />;")
    ).toEqual(['/* inside */']);
  });

  it('decides a SQL body from the tokens before it, not from comments', () => {
    const literal = [
      'INSERT INTO notes(body) VALUES (',
      '  -- keep as',
      '  $$',
      '-- literal, not a comment',
      '$$',
      ');',
    ].join('\n');
    expect(texts('a.sql', literal)).toEqual(['-- keep as']);
    expect(
      texts('a.sql', "DO LANGUAGE 'plpgsql' $$\nBEGIN\n-- inside\nEND;\n$$;")
    ).toEqual(['-- inside']);
    expect(
      texts(
        'a.sql',
        'DO /* note */ LANGUAGE plpgsql $$\nBEGIN\n-- inside\nEND $$;'
      )
    ).toEqual(['/* note */', '-- inside']);
    expect(
      texts(
        'a.sql',
        'CREATE FUNCTION f() RETURNS void AS /* a /* b */ c */ $$\nBEGIN\n-- inside\nEND$$ LANGUAGE plpgsql;'
      )
    ).toEqual(['/* a /* b */ c */', '-- inside']);
  });
});

describe('JSX text that looks like a parameter list', () => {
  it.each([
    'export const Hint = ({ value }: { value: string }) => (\n  <span>(optional): {value}</span>\n);\n// after',
    'const label = <b>(kcal):</b>; // after',
    'const n = <span>(Note): https://kallo.fit</span>; // after',
  ])('reads %j as JSX', (source) => {
    expect(texts('a.tsx', source)).toEqual(['// after']);
  });

  it('finds the end of a parameter list that holds a quoted paren', () => {
    expect(
      texts('a.tsx', "type Parse = <T>(sep?: ')') => T;\n// after")
    ).toEqual(['// after']);
  });
});
