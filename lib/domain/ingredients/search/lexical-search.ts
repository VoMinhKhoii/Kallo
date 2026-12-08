import { getCardCatalog } from '@/lib/ai/matching/cards/catalog';
import { cardIndexCatalog } from '@/lib/ai/matching/cards/search-index/search-index';
import type { IngredientSearchResult } from '@/lib/domain/logging/manual-logging';
import { db } from '@/lib/infra/db/client';
import { fetchRankedSearchRows } from './search-rows';

const CATALOG_WAIT_MS = 500;

export async function lexicalSearch(
  q: string,
  limit: number
): Promise<IngredientSearchResult[]> {
  const catalog =
    (await cardIndexCatalog(CATALOG_WAIT_MS)) ?? (await getCardCatalog(db));
  if (!catalog) return [];
  const ids = catalog.lexical.search(q, limit);
  if (ids.length === 0) return [];
  return fetchRankedSearchRows(
    ids.map((id, rank) => ({ id, similarity: Math.max(0.15, 1 - rank * 0.01) }))
  );
}
