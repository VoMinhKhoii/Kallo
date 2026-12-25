import { execFileSync } from 'node:child_process';
import { appendFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { connect } from './connect';
import { createImmutable, download, upload } from './gcs';
import { runBuild } from './publish';

const { values: args } = parseArgs({
  options: {
    bucket: { type: 'string' },
    force: { type: 'boolean', default: false },
    'dry-run': { type: 'boolean', default: false },
    out: { type: 'string' },
    'cache-dir': { type: 'string' },
  },
});
const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) throw new Error('DATABASE_URL is not set');
if (!args.bucket && !args['dry-run']) throw new Error('--bucket is required');

function checkedOutSha(): string | null {
  try {
    return execFileSync('git', ['rev-parse', 'HEAD'], {
      encoding: 'utf8',
    }).trim();
  } catch {
    return null;
  }
}

const sql = connect(databaseUrl);
try {
  const result = await runBuild(
    {
      sql,
      storage: { download, upload, createImmutable },
      gitSha: checkedOutSha(),
      now: () => new Date(),
      log: (message, detail) =>
        detail === undefined
          ? console.info(`[card-artifact] ${message}`)
          : console.info(`[card-artifact] ${message}`, detail),
    },
    {
      bucket: args.bucket ?? null,
      force: args.force,
      dryRun: args['dry-run'],
      outDir: args.out ?? mkdtempSync(join(tmpdir(), 'card-artifact-')),
      localCacheDir:
        args['cache-dir'] ??
        (args['dry-run'] ? '.cache/card-embeddings' : undefined),
    }
  );
  if (result.kind !== 'dry-run') {
    console.log(`CARD_INDEX_URI=${result.uri}`);
    if (process.env.GITHUB_ENV) {
      appendFileSync(process.env.GITHUB_ENV, `CARD_INDEX_URI=${result.uri}\n`);
    }
  }
} finally {
  await sql.end();
}
