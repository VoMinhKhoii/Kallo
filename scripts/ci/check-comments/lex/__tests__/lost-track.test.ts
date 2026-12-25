// biome-ignore-all lint/suspicious/noTemplateCurlyInString: fixtures are source text in other languages, not templates
import { describe, expect, it } from 'vitest';

import { languageFor } from '../../config.mjs';

const lex = (file: string, source: string) => {
  const language = languageFor(file);
  if (language === null) throw new Error(`no language for ${file}`);
  return language.lex(source);
};

describe('a lexer that loses its place says so', () => {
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
    expect(lex(file, source).lostTrack).not.toBeNull();
  });

  it('reports nothing for code it reads', () => {
    expect(lex('a.tsx', 'const a = <p>hi</p>; // note').lostTrack).toBeNull();
  });
});
