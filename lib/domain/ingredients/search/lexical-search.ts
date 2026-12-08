import { getCardCatalog } from '@/lib/ai/matching/cards/catalog';
import { cardIndexCatalog } from '@/lib/ai/matching/cards/search-index/search-index';
import type { IngredientSearchResult } from '@/lib/domain/logging/manual-logging';
import { db } from '@/lib/infra/db/client';
import { fetchRankedSearchRows, searchUncardedRows } from './search-rows';

const CATALOG_WAIT_MS = 500;
export const MIN_LEXICAL_SCORE = 0.4;

export async function lexicalSearch(
  q: string,
  limit: number
): Promise<IngredientSearchResult[]> {
  const catalog =
    (await cardIndexCatalog(CATALOG_WAIT_MS)) ?? (await getCardCatalog(db));
  const cardHits = catalog
    ? catalog.lexical.searchScored(q, limit, MIN_LEXICAL_SCORE)
    : [];
  const [cardRows, uncardedRows] = await Promise.all([
    fetchRankedSearchRows(
      cardHits.map((hit) => ({ id: hit.id, similarity: hit.score }))
    ),
    searchUncardedRows(q, limit),
  ]);
  if (uncardedRows.length === 0) return cardRows;
  if (cardRows.length === 0) return uncardedRows;
  const seen = new Set<string>();
  return [...cardRows, ...uncardedRows]
    .sort((a, b) => b.similarity - a.similarity)
    .filter((row) => {
      if (seen.has(row.id)) return false;
      seen.add(row.id);
      return true;
    })
    .slice(0, limit);
}
