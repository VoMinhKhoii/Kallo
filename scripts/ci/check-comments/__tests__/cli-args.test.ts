import { describe, expect, it } from 'vitest';

import { parseArgs, under } from '../cli-args.mjs';

describe('parseArgs', () => {
  it('defaults to the check', () => {
    expect(parseArgs([])).toEqual({
      mode: 'check',
      paths: [],
      accept: [],
      ref: 'origin/main',
    });
  });

  it('collects the paths after every --accept', () => {
    const args = ['--write-baseline', '--accept', 'a.ts', '--accept', 'b.ts'];
    expect(parseArgs(args).accept).toEqual(['a.ts', 'b.ts']);
  });

  it('normalises ./ prefixes, trailing slashes and the repo root', () => {
    expect(parseArgs(['--list', './hooks/', 'lib//', '.']).paths).toEqual([
      'hooks',
      'lib',
      '',
    ]);
  });

  it('keeps a git ref as written', () => {
    expect(parseArgs(['--same-code', 'origin/main~2']).ref).toBe(
      'origin/main~2'
    );
  });

  it.each([
    [['--write-basline'], 'unknown option --write-basline'],
    [['--accept', 'a.ts'], '--accept only works with --write-baseline'],
    [['--write-baseline', '--accept'], '--accept needs a path'],
    [['--list', '--stats'], 'pick one of'],
    [['hooks'], 'unexpected argument hooks'],
  ])('refuses %j', (args, error) => {
    expect(parseArgs(args).error).toContain(error);
  });
});

describe('under', () => {
  it('matches a file, a folder and the repo root', () => {
    expect(under(['hooks'])('hooks/ui/a.ts')).toBe(true);
    expect(under(['hooks'])('hooks-extra/a.ts')).toBe(false);
    expect(under(['hooks/ui/a.ts'])('hooks/ui/a.ts')).toBe(true);
    expect(under([''])('lib/a.ts')).toBe(true);
  });
});
