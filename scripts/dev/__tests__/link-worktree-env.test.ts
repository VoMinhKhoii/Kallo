import { execFileSync } from 'node:child_process';
import {
  existsSync,
  mkdtempSync,
  readlinkSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

let root: string;
let main: string;
let worktree: string;

const git = (...args: string[]) =>
  execFileSync(
    'git',
    ['-c', 'user.name=t', '-c', 'user.email=t@example.com', ...args],
    { cwd: main, stdio: 'ignore' }
  );

beforeEach(() => {
  root = realpathSync(mkdtempSync(join(tmpdir(), 'link-env-')));
  main = join(root, 'Kallo');
  worktree = join(root, 'elsewhere', 'wt');
  execFileSync('git', ['init', '-q', main]);
  git('commit', '-q', '--allow-empty', '-m', 'init');
  git('worktree', 'add', '-q', worktree);
});

afterEach(() => rmSync(root, { recursive: true, force: true }));

describe.each([
  ['bash', 'scripts/dev/link-worktree-env.sh'],
  ['node', 'scripts/dev/link-worktree-env.mjs'],
])('%s %s', (runner, script) => {
  const run = (cwd: string) =>
    execFileSync(runner, [resolve(script)], { cwd, encoding: 'utf8' });

  it('links the main checkout env into a worktree kept anywhere', () => {
    writeFileSync(join(main, '.env.local'), 'A=1');
    run(worktree);
    expect(readlinkSync(join(worktree, '.env.local'))).toBe(
      join(main, '.env.local')
    );
    expect(run(worktree)).toBe('');
  });

  it('does nothing in the main checkout or without an env to link', () => {
    run(main);
    run(worktree);
    expect(existsSync(join(main, '.env.local'))).toBe(false);
    expect(existsSync(join(worktree, '.env.local'))).toBe(false);
  });
});
