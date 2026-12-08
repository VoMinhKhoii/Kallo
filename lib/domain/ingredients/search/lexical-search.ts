import { getCardCatalog } from '@/lib/ai/matching/cards/catalog';
import { cardIndexCatalog } from '@/lib/ai/matching/cards/search-index/search-index';
import type { IngredientSearchResult } from '@/lib/domain/logging/manual-logging';
import { db } from '@/lib/infra/db/client';
import { fetchRankedSearchRows } from './search-rows';

const LEXICAL_CATALOG_WAIT_MS = 500;
export const MIN_LEXICAL_SCORE = 0.4;

export async function lexicalSearch(
  q: string,
  limit: number
): Promise<IngredientSearchResult[]> {
  const catalog =
    (await cardIndexCatalog(LEXICAL_CATALOG_WAIT_MS)) ??
    (await getCardCatalog(db));
  if (!catalog) return [];
  const cardHits = catalog.lexical.searchScored(q, limit, MIN_LEXICAL_SCORE);
  if (cardHits.length === 0) return [];
  return fetchRankedSearchRows(
    cardHits.map((hit) => ({ id: hit.id, similarity: hit.score }))
  );
}
