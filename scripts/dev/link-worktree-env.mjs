#!/usr/bin/env node
import { spawnSync } from 'node:child_process';
import {
  constants,
  copyFileSync,
  existsSync,
  lstatSync,
  statSync,
  symlinkSync,
} from 'node:fs';
import path from 'node:path';

const cwd = process.cwd();
if (!statSync('.git', { throwIfNoEntry: false })?.isFile()) {
  process.exit(0);
}

const git = spawnSync(
  'git',
  ['rev-parse', '--path-format=absolute', '--git-common-dir'],
  { encoding: 'utf8' }
);
if (git.status !== 0) {
  process.exit(0);
}

const src = path.join(path.dirname(git.stdout.trim()), '.env.local');
const dst = path.join(cwd, '.env.local');

if (existsSync(dst)) {
  process.exit(0);
}

try {
  if (lstatSync(dst).isSymbolicLink()) {
    process.exit(0);
  }
} catch {
  // dst does not exist
}

if (!existsSync(src) || !statSync(src).isFile()) {
  process.exit(0);
}

try {
  symlinkSync(src, dst);
  console.log(`linked .env.local -> ${src}`);
} catch {
  try {
    copyFileSync(src, dst, constants.COPYFILE_EXCL);
    console.log(`copied .env.local -> ${src}`);
  } catch (copyErr) {
    if (
      typeof copyErr === 'object' &&
      copyErr !== null &&
      'code' in copyErr &&
      copyErr.code === 'EEXIST'
    ) {
      process.exit(0);
    }
    console.error('Failed to link or copy .env.local:', copyErr);
    process.exitCode = 1;
  }
}
