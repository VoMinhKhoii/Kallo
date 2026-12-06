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

describe('JSX text and JSX expression containers', () => {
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

  it('still reads JSX whose text starts with a parenthesis', () => {
    expect(texts('a.tsx', 'const a = <span>(beta)</span>; // after')).toEqual([
      '// after',
    ]);
  });

  it('reads a boolean prop named extends as JSX', () => {
    expect(texts('a.tsx', 'const a = <Comp extends />; // after')).toEqual([
      '// after',
    ]);
    expect(
      texts('a.tsx', 'const a = <Comp extends>see https://kallo.fit</Comp>;')
    ).toEqual([]);
  });
});

describe('TSX generics are not JSX', () => {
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

describe('JSX type arguments', () => {
  it('reads templates and escaped quotes inside JSX type arguments', () => {
    expect(
      texts('a.tsx', 'const el = <Link<`https://${string}`> />;\n// after')
    ).toEqual(['// after']);
    expect(
      texts('a.tsx', "const el = <Comp<'a\\'b' | /* inside */ 'c\\'d'> />;")
    ).toEqual(['/* inside */']);
  });
});

describe('closing tags', () => {
  it.each([
    'const a = <Größe>x</Größe>; // after',
    'const a = <div>x</div /* inside */>; // after',
  ])('reads %j', (source) => {
    expect(lex('a.tsx', source).lostTrack).toBeNull();
    expect(texts('a.tsx', source)).toContain('// after');
  });
});

describe('signatures in type positions', () => {
  it.each([
    'interface Formatter {\n  <T>(value: T): string;\n}\n// after',
    'type Parser = { <T>(input: string): T };\n// after',
    'interface Ctor { new <T>(value: T): Box<T>; }\n// after',
    'export default function* <T>(x: T) { yield x; }\n// after',
  ])('reads %j as code', (source) => {
    expect(lex('a.tsx', source).lostTrack).toBeNull();
    expect(texts('a.tsx', source)).toEqual(['// after']);
  });

  it.each([
    'export const Example = () => <code>(x) => x</code>; // after',
    'const hint = <span>(1 cup) => 240 ml</span>; // after',
    "const a = <span>(don't)</span>;\nconst fn = (\n  x = <span>it's ok</span>\n) => x;\n// after",
    'const a = (\n  <span>\n    (optional): {value}\n  </span>\n); // after',
  ])('reads %j as JSX', (source) => {
    expect(lex('a.tsx', source).lostTrack).toBeNull();
    expect(texts('a.tsx', source)).toEqual(['// after']);
  });
});
