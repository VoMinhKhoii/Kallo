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

describe('SQL strings and block comments', () => {
  it('skips quoted text and finds nested block comments', () => {
    const source = [
      "select 'it''s -- text', \"col--name\" -- real",
      'from t /* a /* b */ c */;',
      "select E'\\' -- still text';",
    ].join('\n');
    expect(texts('a.sql', source)).toEqual(['-- real', '/* a /* b */ c */']);
  });
});

describe('SQL dollar quoting', () => {
  it('finds comments inside function bodies', () => {
    const source =
      'create function f() returns void as $$\n-- body note\nbegin end;\n$$ language plpgsql;';
    expect(texts('a.sql', source)).toEqual(['-- body note']);
  });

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
