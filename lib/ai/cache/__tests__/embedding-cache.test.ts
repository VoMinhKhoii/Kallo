import type { PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  type Mock,
  vi,
} from 'vitest';
import {
  cacheQueryEmbedding,
  clearMemoryCache,
  getMemoryCacheStats,
  normalizeIngredientKey,
  resolveQueryEmbedding,
  warmEmbeddingCache,
} from '@/lib/ai/cache/embedding-cache';
import type * as schema from '@/lib/infra/db/schema';

type MockDb = {
  execute: Mock;
};

function asDb(mock: MockDb): PostgresJsDatabase<typeof schema> {
  return mock as unknown as PostgresJsDatabase<typeof schema>;
}

function createMockDb(): MockDb {
  return { execute: vi.fn() };
}

beforeEach(() => {
  clearMemoryCache();
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});

const SAMPLE_EMBEDDING = Array(768).fill(0.1);

describe('normalizeIngredientKey', () => {
  it('lowercases and trims', () => {
    expect(normalizeIngredientKey('  Thịt Bò  ')).toBe('thịt bò');
  });

  it('normalizes NFC vs NFD to the same key', () => {
    const nfc = 'thịt bò'.normalize('NFC');
    const nfd = 'thịt bò'.normalize('NFD');
    expect(nfc).not.toBe(nfd);
    expect(normalizeIngredientKey(nfc)).toBe(normalizeIngredientKey(nfd));
  });

  it('handles empty and whitespace-only strings', () => {
    expect(normalizeIngredientKey('')).toBe('');
    expect(normalizeIngredientKey('   ')).toBe('');
  });

  it('strips tabs, newlines, and mixed whitespace', () => {
    expect(normalizeIngredientKey('\t Gạo \n')).toBe('gạo');
    expect(normalizeIngredientKey('  \t\n  ')).toBe('');
  });

  it('is idempotent', () => {
    const once = normalizeIngredientKey('Thịt Bò');
    expect(normalizeIngredientKey(once)).toBe(once);
  });

  it('preserves internal spaces', () => {
    expect(normalizeIngredientKey('thịt  bò  xào')).toBe('thịt  bò  xào');
  });
});

describe('L1 query embedding cache', () => {
  it('returns null on miss without querying Postgres', async () => {
    const db = createMockDb();
    expect(await resolveQueryEmbedding('unknown', asDb(db))).toBeNull();
    expect(db.execute).not.toHaveBeenCalled();
  });

  it('stores and retrieves normalized keys purely in memory without touching Postgres', async () => {
    const db = createMockDb();
    cacheQueryEmbedding('  Thịt Bò  ', SAMPLE_EMBEDDING, asDb(db));
    expect(getMemoryCacheStats().size).toBe(1);
    expect(db.execute).not.toHaveBeenCalled();

    const resolved = await resolveQueryEmbedding('thịt bò', asDb(db));
    expect(resolved).toEqual(SAMPLE_EMBEDDING);
    expect(db.execute).not.toHaveBeenCalled();
  });

  it('matches NFC and NFD forms to the same cached vector', async () => {
    const db = createMockDb();
    const nfc = 'thịt bò'.normalize('NFC');
    const nfd = 'thịt bò'.normalize('NFD');

    cacheQueryEmbedding(nfc, SAMPLE_EMBEDDING, asDb(db));
    expect(await resolveQueryEmbedding(nfd, asDb(db))).toEqual(
      SAMPLE_EMBEDDING
    );
  });

  it('overwrites existing entry on same normalized key', async () => {
    const db = createMockDb();
    const first = Array(768).fill(0.1);
    const second = Array(768).fill(0.9);
    cacheQueryEmbedding('Thịt Bò', first, asDb(db));
    cacheQueryEmbedding('thịt bò', second, asDb(db));

    expect(getMemoryCacheStats().size).toBe(1);
    expect(await resolveQueryEmbedding('thịt bò', asDb(db))).toEqual(second);
  });

  it('warmEmbeddingCache is a no-op that never queries Postgres', async () => {
    const db = createMockDb();
    await warmEmbeddingCache(asDb(db));
    expect(db.execute).not.toHaveBeenCalled();
    expect(getMemoryCacheStats().size).toBe(0);
  });
});

describe('PIPELINE_EMBEDDING_CACHE_ENABLED', () => {
  it('resolveQueryEmbedding returns null when disabled', async () => {
    vi.stubEnv('PIPELINE_EMBEDDING_CACHE_ENABLED', 'false');
    const db = createMockDb();
    cacheQueryEmbedding('gạo', SAMPLE_EMBEDDING, asDb(db));
    expect(await resolveQueryEmbedding('gạo', asDb(db))).toBeNull();
    expect(getMemoryCacheStats().size).toBe(0);
    expect(db.execute).not.toHaveBeenCalled();
  });
});
