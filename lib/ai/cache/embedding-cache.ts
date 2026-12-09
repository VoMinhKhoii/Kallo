import type { PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import { readBooleanEnv } from '@/lib/ai/pipeline/config/feature-flags';
import type * as schema from '@/lib/infra/db/schema';

const MAX_MEMORY_ENTRIES = 5_000;

export function normalizeIngredientKey(name: string): string {
  return name.normalize('NFC').toLowerCase().trim();
}

const memoryCache = new Map<string, number[]>();

export function getMemoryCacheStats() {
  return { size: memoryCache.size };
}

export function clearMemoryCache() {
  memoryCache.clear();
}

const isEmbeddingCacheEnabled = () =>
  readBooleanEnv('PIPELINE_EMBEDDING_CACHE_ENABLED', true);

export async function warmEmbeddingCache(
  _db: PostgresJsDatabase<typeof schema>
): Promise<void> {}

export async function resolveQueryEmbedding(
  ingredientName: string,
  _db: PostgresJsDatabase<typeof schema>
): Promise<number[] | null> {
  if (!isEmbeddingCacheEnabled()) return null;
  const normalized = normalizeIngredientKey(ingredientName);
  const cached = memoryCache.get(normalized);
  if (!cached) return null;
  memoryCache.delete(normalized);
  memoryCache.set(normalized, cached);
  return cached;
}

export function cacheQueryEmbedding(
  ingredientName: string,
  embedding: number[],
  _db: PostgresJsDatabase<typeof schema>
): void {
  if (!isEmbeddingCacheEnabled()) return;
  const normalized = normalizeIngredientKey(ingredientName);
  if (memoryCache.has(normalized)) {
    memoryCache.delete(normalized);
  } else if (memoryCache.size >= MAX_MEMORY_ENTRIES) {
    const oldest = memoryCache.keys().next().value;
    if (oldest !== undefined) memoryCache.delete(oldest);
  }
  memoryCache.set(normalized, embedding);
}
