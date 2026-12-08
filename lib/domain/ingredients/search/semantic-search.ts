import {
  cacheQueryEmbedding,
  resolveQueryEmbedding,
} from '@/lib/ai/cache/embedding-cache';
import { searchCardIndex } from '@/lib/ai/matching/cards/search-index/search-index';
import {
  createGeminiClient,
  resolveGeminiProvider,
} from '@/lib/ai/provider/provider';
import { safeError } from '@/lib/core/errors/safe-error';
import type { IngredientSearchResult } from '@/lib/domain/logging/manual-logging';
import { db } from '@/lib/infra/db/client';
import { fetchRankedSearchRows } from './search-rows';

const SEMANTIC_VECTOR_THRESHOLD = 0.72;
const MIN_SEMANTIC_QUERY_LENGTH = 2;
const SEMANTIC_SEARCH_TIMEOUT_MS = 3_000;

async function resolveEmbedding(
  q: string,
  allowLiveEmbedding: boolean
): Promise<number[] | null> {
  const cached = await resolveQueryEmbedding(q, db);
  if (cached) return cached;
  if (!allowLiveEmbedding) return null;
  const gemini = createGeminiClient(resolveGeminiProvider());
  const [generated] = await gemini.generateEmbeddingBatch([q]);
  if (!generated) return null;
  cacheQueryEmbedding(q, generated, db);
  return generated;
}

export async function semanticSupplement(
  q: string,
  limit: number,
  allowLiveEmbedding: boolean
): Promise<IngredientSearchResult[]> {
  if (q.length < MIN_SEMANTIC_QUERY_LENGTH) return [];
  try {
    const embedding = await resolveEmbedding(q, allowLiveEmbedding);
    if (!embedding) return [];
    const [hits = []] = await searchCardIndex(
      [embedding],
      SEMANTIC_SEARCH_TIMEOUT_MS
    );
    const matched = hits
      .filter((hit) => hit.similarity >= SEMANTIC_VECTOR_THRESHOLD)
      .slice(0, limit);
    if (matched.length === 0) return [];
    const rows = await fetchRankedSearchRows(matched);
    return rows.map((row) => ({ ...row, semantic: true }));
  } catch (error) {
    console.warn(
      '[ingredient-search] semantic supplement failed; lexical results only:',
      safeError(error)
    );
    return [];
  }
}
