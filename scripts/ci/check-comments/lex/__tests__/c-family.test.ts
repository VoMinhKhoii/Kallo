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

describe('Dart strings', () => {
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

describe('Swift and Kotlin strings', () => {
  it('handles Swift interpolation', () => {
    const source = 'let s = "a \\(f("//")) b" // real';
    expect(texts('a.swift', source)).toEqual(['// real']);
  });

  it('handles Kotlin templates', () => {
    const source = 'val s = "a ${f("//")} b" // real';
    expect(texts('a.kt', source)).toEqual(['// real']);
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
});

describe('CSS block comments', () => {
  it('has block comments only', () => {
    const source = 'a { background: url(//cdn/x.png); } /* real */';
    expect(texts('a.css', source)).toEqual(['/* real */']);
  });

  it('closes a CSS comment that ends in /*/', () => {
    expect(
      texts('a.css', '/* http://example.com/*/\nbody { color: red; } /* two */')
    ).toEqual(['/* http://example.com/*/', '/* two */']);
  });
});
