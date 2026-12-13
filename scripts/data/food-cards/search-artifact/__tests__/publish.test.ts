import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { EMBEDDING_STORE_POINTER } from '../embeddings/embeddings';
import { type BuildOptions, runBuild } from '../publish';
import {
  cardData,
  fakeDatabase,
  fakeEmbedder,
  memoryBucket,
} from './card-data-doubles';

const data = cardData(160);
const dirs: string[] = [];
afterEach(() => {
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
});

function options(over: Partial<BuildOptions> = {}): BuildOptions {
  const outDir = mkdtempSync(join(tmpdir(), 'publish-test-'));
  dirs.push(outDir);
  return { bucket: 'b', force: false, dryRun: false, outDir, ...over };
}

function deps(
  db: ReturnType<typeof fakeDatabase>,
  storage: ReturnType<typeof memoryBucket>['storage'],
  at = '2026-10-15T01:02:03.000Z',
  embedMissing = fakeEmbedder(data)
) {
  return {
    sql: db.sql,
    storage,
    gitSha: 'abc123',
    now: () => new Date(at),
    log: () => {},
    embedMissing,
  };
}

const artifactPointerOf = (bucket: ReturnType<typeof memoryBucket>) =>
  [...bucket.objects.keys()].find(
    (k) => k.includes('/by-key/') && k !== EMBEDDING_STORE_POINTER
  ) as string;

describe('runBuild', () => {
  it('embeds missing strings, saves the GCS embedding store, and publishes the artifact', async () => {
    const db = fakeDatabase(data);
    const bucket = memoryBucket();
    const embedMissing = fakeEmbedder(data);

    const result = await runBuild(
      deps(db, bucket.storage, '2026-10-15T01:02:03.000Z', embedMissing),
      options()
    );

    expect(result.kind).toBe('published');
    const buildId = (result as { uri: string }).uri.split('/').at(-1);
    expect(buildId).toMatch(/^[0-9a-f]{12}-20261015T010203Z$/);
    expect(embedMissing).toHaveBeenCalledTimes(1);
    expect(bucket.objects.has(EMBEDDING_STORE_POINTER)).toBe(true);
    expect(bucket.writes.slice(-6)).toEqual([
      `f1/${buildId}/catalog.json`,
      `f1/${buildId}/texts.f16`,
      `f1/${buildId}/text-rows.json`,
      `f1/${buildId}/index.usearch`,
      `f1/${buildId}/manifest.json`,
      artifactPointerOf(bucket),
    ]);
    expect(db.modes).toEqual([
      'read only',
      'isolation level repeatable read read only',
      'read only',
    ]);
  });

  it('bootstraps from legacy food_card_texts without calling the embedder', async () => {
    const db = fakeDatabase(data, { legacyTablePresent: true });
    const bucket = memoryBucket();
    const embedMissing = vi.fn();

    const result = await runBuild(
      deps(db, bucket.storage, '2026-10-15T01:02:03.000Z', embedMissing),
      options()
    );

    expect(result.kind).toBe('published');
    expect(embedMissing).not.toHaveBeenCalled();
    expect(bucket.objects.has(EMBEDDING_STORE_POINTER)).toBe(true);
  });

  it('reuses the published build for an unchanged key without touching vectors or embeddings', async () => {
    const bucket = memoryBucket();
    const first = await runBuild(
      deps(fakeDatabase(data), bucket.storage),
      options()
    );
    const db = fakeDatabase(data);
    const embedMissing = vi.fn();

    const second = await runBuild(
      deps(db, bucket.storage, '2026-10-15T01:02:03.000Z', embedMissing),
      options()
    );

    expect(second).toEqual({
      kind: 'reused',
      uri: (first as { uri: string }).uri,
    });
    expect(embedMissing).not.toHaveBeenCalled();
    expect(db.modes).toEqual(['read only']);
  });

  it('with --force, rebuilds from the GCS embedding store without re-embedding', async () => {
    const bucket = memoryBucket();
    await runBuild(deps(fakeDatabase(data), bucket.storage), options());
    const embedMissing = vi.fn();

    const forced = await runBuild(
      deps(
        fakeDatabase(data),
        bucket.storage,
        '2026-10-16T00:00:00.000Z',
        embedMissing
      ),
      options({ force: true })
    );

    expect(forced.kind).toBe('published');
    expect(embedMissing).not.toHaveBeenCalled();
    const pointer = JSON.parse(
      bucket.objects.get(artifactPointerOf(bucket))!.body.toString()
    );
    expect(pointer.uri).toBe((forced as { uri: string }).uri);
    expect(pointer.buildId).toMatch(/-20261016T000000Z$/);
  });

  it('without --force, adopts the build another run published first', async () => {
    const bucket = memoryBucket();
    const originalUpload = bucket.storage.upload;
    bucket.storage.upload = async (b, name, body, gen, type) => {
      if (
        name.includes('/by-key/') &&
        name !== EMBEDDING_STORE_POINTER &&
        !bucket.objects.has(name)
      ) {
        const key = name.slice('f1/by-key/'.length, -'.json'.length);
        const other = {
          buildId: 'other-build',
          key,
          uri: 'gs://b/f1/other-build',
        };
        bucket.put(name, Buffer.from(JSON.stringify(other)));
      }
      return originalUpload(b, name, body, gen, type);
    };

    const result = await runBuild(
      deps(fakeDatabase(data), bucket.storage),
      options()
    );

    expect(result).toEqual({ kind: 'published', uri: 'gs://b/f1/other-build' });
  });

  it('treats its own landed write (response lost) as published', async () => {
    const bucket = memoryBucket();
    const originalUpload = bucket.storage.upload;
    bucket.storage.upload = async (b, name, body, gen, type) => {
      if (
        name.includes('/by-key/') &&
        name !== EMBEDDING_STORE_POINTER &&
        !bucket.objects.has(name)
      ) {
        bucket.put(name, body);
        return false;
      }
      return originalUpload(b, name, body, gen, type);
    };

    const result = await runBuild(
      deps(fakeDatabase(data), bucket.storage),
      options()
    );

    expect(result.kind).toBe('published');
    const pointer = JSON.parse(
      bucket.objects.get(artifactPointerOf(bucket))!.body.toString()
    );
    expect((result as { uri: string }).uri).toBe(pointer.uri);
  });

  it('with --force, gives up after the pointer keeps changing underneath it', async () => {
    const bucket = memoryBucket();
    await runBuild(deps(fakeDatabase(data), bucket.storage), options());
    const originalUpload = bucket.storage.upload;
    bucket.storage.upload = async (b, name, body, gen, type) => {
      if (name !== EMBEDDING_STORE_POINTER) return false;
      return originalUpload(b, name, body, gen, type);
    };

    await expect(
      runBuild(
        deps(fakeDatabase(data), bucket.storage, '2026-10-17T00:00:00.000Z'),
        options({ force: true })
      )
    ).rejects.toThrow(/could not update/);
  });

  it('refuses a pointer that names another key or bucket', async () => {
    const bucket = memoryBucket();
    await runBuild(deps(fakeDatabase(data), bucket.storage), options());
    const name = artifactPointerOf(bucket);
    bucket.put(
      name,
      Buffer.from(
        JSON.stringify({ buildId: 'x', key: 'wrong', uri: 'gs://b/f1/x' })
      )
    );

    await expect(
      runBuild(deps(fakeDatabase(data), bucket.storage), options())
    ).rejects.toThrow(/names key wrong/);
  });

  it('a dry run builds into a fresh directory, caches locally, and touches no GCS storage', async () => {
    const bucket = memoryBucket();
    const outDir = join(options().outDir, 'nested', 'out');
    const localCacheDir = join(options().outDir, 'cache');

    const result = await runBuild(
      deps(fakeDatabase(data), bucket.storage),
      options({ dryRun: true, outDir, localCacheDir })
    );

    expect(result.kind).toBe('dry-run');
    expect(existsSync(join(outDir, 'manifest.json'))).toBe(true);
    expect(existsSync(join(localCacheDir, 'vectors.f16'))).toBe(true);
    expect(bucket.writes).toEqual([]);
  });
});
