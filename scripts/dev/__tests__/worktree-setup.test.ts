import { execFileSync } from 'node:child_process';
import {
  existsSync,
  mkdirSync,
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

  it('does nothing without an env to link', () => {
    run(worktree);
    expect(existsSync(join(worktree, '.env.local'))).toBe(false);
  });

  it('stays quiet when the main checkout is gone, so bun dev still starts', () => {
    rmSync(main, { recursive: true });
    expect(run(worktree)).toBe('');
  });

  it('does nothing outside the root of a worktree', () => {
    const folder = join(main, 'apps');
    mkdirSync(folder);
    writeFileSync(join(main, '.env.local'), 'A=1');
    run(folder);
    expect(existsSync(join(folder, '.env.local'))).toBe(false);
  });
});

describe('.claude/hooks/install-deps.sh', () => {
  const installsIn = (cwd: string) => {
    const bin = join(root, 'bin');
    const called = join(root, 'called');
    rmSync(called, { force: true });
    mkdirSync(bin, { recursive: true });
    writeFileSync(join(bin, 'bun'), `#!/bin/sh\necho "$@" > "${called}"\n`, {
      mode: 0o755,
    });
    execFileSync(resolve('.claude/hooks/install-deps.sh'), {
      env: {
        ...process.env,
        PATH: `${bin}:/usr/bin:/bin`,
        CLAUDE_PROJECT_DIR: cwd,
      },
      stdio: 'ignore',
    });
    return existsSync(called);
  };

  it('installs once in a fresh worktree', () => {
    expect(installsIn(worktree)).toBe(true);
    mkdirSync(join(worktree, 'node_modules'));
    expect(installsIn(worktree)).toBe(false);
  });

  it('never installs in a plain checkout, where CI reviews PR code', () => {
    expect(installsIn(main)).toBe(false);
  });
});
