import { describe, expect, it } from 'vitest';

import { pathsAfter, under } from '../cli-args.mjs';

describe('pathsAfter', () => {
  it('collects the paths after every use of a flag', () => {
    const args = ['--write-baseline', '--accept', 'a.ts', '--accept', 'b.ts'];
    expect(pathsAfter(args, '--accept')).toEqual(['a.ts', 'b.ts']);
  });

  it('normalises ./ prefixes and trailing slashes', () => {
    expect(pathsAfter(['--list', './hooks/', 'lib//'], '--list')).toEqual([
      'hooks',
      'lib',
    ]);
  });
});

describe('under', () => {
  it('matches a file, a folder and the repo root', () => {
    expect(under(['hooks'])('hooks/ui/a.ts')).toBe(true);
    expect(under(['hooks'])('hooks-extra/a.ts')).toBe(false);
    expect(under(['hooks/ui/a.ts'])('hooks/ui/a.ts')).toBe(true);
    expect(under([''])('lib/a.ts')).toBe(true);
    expect(under(pathsAfter(['--list', '.'], '--list'))('lib/a.ts')).toBe(true);
  });
});
