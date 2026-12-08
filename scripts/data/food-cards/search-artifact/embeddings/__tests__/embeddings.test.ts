import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DIMS } from '@/lib/ai/matching/cards/search-index/search-core.mjs';
import type { ReadOnlySql } from '../../connect';
import type { Storage } from '../../publish';
import { EMBEDDING_STORE_POINTER, resolveCardEmbeddings } from '../embeddings';

const tempDirs: string[] = [];

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir) rmSync(dir, { recursive: true, force: true });
  }
});

function unitVec(seed: number): Uint16Array {
  const vec = new Uint16Array(DIMS);
  vec[seed % DIMS] = 0x3c00;
  return vec;
}

function makeMemoryStorage(): {
  storage: Storage;
  objects: Map<string, { body: Buffer; generation: number }>;
} {
  const objects = new Map<string, { body: Buffer; generation: number }>();
  let gen = 1;
  const storage: Storage = {
    download: async (_bucket, name) => {
      const hit = objects.get(name);
      if (!hit) return null;
      return { body: hit.body, generation: String(hit.generation) };
    },
    upload: async (_bucket, name, body, ifGenerationMatch) => {
      const current = objects.get(name);
      const currentGen = current ? String(current.generation) : '0';
      if (currentGen !== ifGenerationMatch) return false;
      objects.set(name, { body: Buffer.from(body), generation: ++gen });
      return true;
    },
    createImmutable: async (_bucket, name, body) => {
      if (!objects.has(name)) {
        objects.set(name, { body: Buffer.from(body), generation: ++gen });
      }
    },
  };
  return { storage, objects };
}

function makeSqlSpy(): { sql: ReadOnlySql; begin: ReturnType<typeof vi.fn> } {
  const begin = vi.fn(async () => {
    throw new Error('legacy table should not be queried');
  });
  return { sql: { begin } as unknown as ReadOnlySql, begin };
}

describe('resolveCardEmbeddings — model version safety', () => {
  it('never seeds from food_card_texts when embeddingModel differs from gemini-embedding-001', async () => {
    const { storage, objects } = makeMemoryStorage();
    const { sql, begin } = makeSqlSpy();
    const embedMissing = vi.fn(async (texts: string[]) =>
      texts.map((_, i) => unitVec(i + 1))
    );

    const first = await resolveCardEmbeddings({
      sql: {
        begin: async (_mode: string, fn: (tx: unknown) => Promise<unknown>) =>
          fn({ unsafe: async () => [{ present: false }] }),
      } as unknown as ReadOnlySql,
      storage,
      bucket: 'test-bucket',
      dryRun: false,
      texts: ['pho bo', 'com trang'],
      embedMissing,
      embeddingModel: 'gemini-embedding-001',
      log: () => {},
    });
    await first.persistCache();

    embedMissing.mockClear();
    const second = await resolveCardEmbeddings({
      sql,
      storage,
      bucket: 'test-bucket',
      dryRun: false,
      texts: ['pho bo', 'com trang'],
      embedMissing,
      embeddingModel: 'gemini-embedding-002',
      log: () => {},
    });

    expect(begin).not.toHaveBeenCalled();
    expect(second.seededFromDb).toBe(0);
    expect(second.embeddedCount).toBe(2);
    expect(embedMissing).toHaveBeenCalledWith(['pho bo', 'com trang']);
    await second.persistCache();

    const pointer = JSON.parse(
      objects.get(EMBEDDING_STORE_POINTER)?.body.toString('utf8') ?? '{}'
    );
    expect(pointer.model).toBe('gemini-embedding-002');
  });

  it('reuses local cache for the same model and ignores it on model change or missing meta.json', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'card-emb-cache-'));
    tempDirs.push(dir);
    const { storage } = makeMemoryStorage();
    const { sql } = makeSqlSpy();
    const embedMissing = vi.fn(async (texts: string[]) =>
      texts.map((_, i) => unitVec(i + 1))
    );

    const run1 = await resolveCardEmbeddings({
      sql,
      storage,
      bucket: null,
      dryRun: true,
      localCacheDir: dir,
      texts: ['pho bo'],
      embedMissing,
      embeddingModel: 'gemini-embedding-002',
      log: () => {},
    });
    await run1.persistCache();
    expect(embedMissing).toHaveBeenCalledTimes(1);

    embedMissing.mockClear();
    const run2 = await resolveCardEmbeddings({
      sql,
      storage,
      bucket: null,
      dryRun: true,
      localCacheDir: dir,
      texts: ['pho bo'],
      embedMissing,
      embeddingModel: 'gemini-embedding-002',
      log: () => {},
    });
    expect(run2.embeddedCount).toBe(0);
    expect(embedMissing).not.toHaveBeenCalled();

    const run3 = await resolveCardEmbeddings({
      sql,
      storage,
      bucket: null,
      dryRun: true,
      localCacheDir: dir,
      texts: ['pho bo'],
      embedMissing,
      embeddingModel: 'gemini-embedding-003',
      log: () => {},
    });
    expect(run3.embeddedCount).toBe(1);
    expect(embedMissing).toHaveBeenCalledWith(['pho bo']);

    const unversionedDir = mkdtempSync(join(tmpdir(), 'card-emb-unversioned-'));
    tempDirs.push(unversionedDir);
    writeFileSync(
      join(unversionedDir, 'texts.json'),
      JSON.stringify(['pho bo'])
    );
    writeFileSync(
      join(unversionedDir, 'vectors.f16'),
      Buffer.from(unitVec(1).buffer)
    );
    embedMissing.mockClear();
    const run4 = await resolveCardEmbeddings({
      sql,
      storage,
      bucket: null,
      dryRun: true,
      localCacheDir: unversionedDir,
      texts: ['pho bo'],
      embedMissing,
      embeddingModel: 'gemini-embedding-002',
      log: () => {},
    });
    expect(run4.embeddedCount).toBe(1);
  });
});
