/* eslint-disable no-template-curly-in-string -- fixtures are source text in other languages, not templates */
import { describe, expect, it } from 'vitest';

import { counted, readComments } from '../scan.mjs';

const texts = (file: string, source: string) =>
  counted(readComments(file, source).comments).map(
    (comment: { text: string }) => comment.text
  );

describe('directives are not counted', () => {
  it.each([
    '// eslint-disable-next-line no-control-regex -- the SDK types it so',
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

  it('allows the statement breakpoints drizzle-kit writes', () => {
    const source =
      'ALTER TABLE t ADD c int;--> statement-breakpoint\nCREATE INDEX i ON t (c);';
    expect(texts('a.sql', source)).toEqual([]);
  });
});

describe('directives belong to their language', () => {
  it('counts a TypeScript comment that only looks like a Dart directive', () => {
    expect(
      texts('a.ts', '// ignore: this is prose in TypeScript\nrun();')
    ).toEqual(['// ignore: this is prose in TypeScript']);
  });

  it('counts prose that starts with a bundler hint', () => {
    const source = '/* webpackChunkName is how we name chunks */\nrun();';
    expect(texts('a.ts', source)).toEqual([
      '/* webpackChunkName is how we name chunks */',
    ]);
  });

  it('counts prose after a Dart ignore', () => {
    expect(texts('a.dart', '// ignore: this is prose\nvoid main() {}')).toEqual(
      ['// ignore: this is prose']
    );
  });
});

describe('eslint directives', () => {
  it.each([
    '// eslint-disable-next-block no-alert',
    '/* eslint-enable-later */',
  ])('counts %s, which bun lint does not know', (comment) => {
    expect(texts('a.ts', `${comment}\nrun();`)).toEqual([comment]);
  });

  it('allows a bare one', () => {
    expect(texts('a.ts', '/*eslint-disable*/\nrun();')).toEqual([]);
  });
});

describe('directives in their full forms', () => {
  it.each([
    ['a.dart', '// ignore_for_file: type=lint'],
    ['a.dart', '// ignore: UNUSED_IMPORT'],
    ['a.dart', '// ignore: custom_lint/some_rule, deprecated_member_use'],
    ['a.ts', '/* webpackChunkName: "x", webpackPrefetch: true */'],
    ['a.ts', '/* webpackIgnore: true, turbopackIgnore: true */'],
    ['a.ts', '/* webpackChunkName: "x", webpackPrefetch: 2 */'],
    ['a.ts', '/* webpackInclude: /locale\\/.*\\.json$/ */'],
    ['a.ts', '/* webpackChunkName: "a\\"b" */'],
  ])('allows %s %s', (file, directive) => {
    expect(texts(file, `${directive}\nrun();`)).toEqual([]);
  });
});
