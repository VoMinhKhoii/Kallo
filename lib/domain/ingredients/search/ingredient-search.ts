// The public entry for deterministic ingredient search: the one function
// `GET /api/v1/ingredients/search` calls. Everything else in this folder is
// folder-private — the retrieval arms, the fusion, and the row parsers.

import type { IngredientSearchResult } from '@/lib/domain/logging/manual-logging';
import { attachCardDisplay } from './card-enrichment';
import { lexicalSearch, MIN_LEXICAL_SCORE } from './lexical-search';
import { loadRecentIngredients } from './recent-ingredients';
import { rrfFuse } from './rrf-fusion';
import { searchUncardedRows } from './search-rows';
import { semanticSupplement } from './semantic-search';
import { backfillWithSubstringMatches } from './substring-backfill';

export interface IngredientSearchParams {
  /** Whose recents to show when `q` is empty. */
  userId: string;
  /** Already trimmed by the request contract; empty means "recent foods". */
  q: string;
  limit: number;
  /**
   * Whether a cache miss may embed `q` with a live AI-provider call — true
   * only for a user who consented to third-party AI processing. Without it
   * the semantic arm answers from cached embeddings alone, so the search is
   * trigram-led but never refused.
   */
  allowLiveEmbedding: boolean;
  /** Grams in one bowl of plain rice for this user's country — where the
   *  amount ruler starts a rice result. */
  riceBowlG?: number;
}

/**
 * Ranked ingredient candidates for the manual-logging picker.
 *
 * An empty query is the pre-typing state and answers with the user's recent
 * foods. Otherwise both retrieval arms run in parallel and are rank-fused. A
 * high lexical score is NOT trustworthy on its own — word_similarity
 * saturates, tying many rows that merely share a token with the query — so we
 * never let it suppress the embedding arm. The embedding arm degrades to []
 * on failure (and is skipped for 1-char queries), so the worst case is plain
 * lexical ranking, topped up by the substring backfill.
 */
export async function searchIngredients({
  userId,
  q,
  limit,
  allowLiveEmbedding,
  riceBowlG,
}: IngredientSearchParams): Promise<IngredientSearchResult[]> {
  return attachCardDisplay(
    await rankedResults({ userId, q, limit, allowLiveEmbedding }),
    riceBowlG
  );
}

function mergeUncardedHits(
  fused: IngredientSearchResult[],
  uncarded: IngredientSearchResult[],
  bestCardLexicalScore: number,
  limit: number
): IngredientSearchResult[] {
  if (uncarded.length === 0 || limit <= 0) return fused.slice(0, limit);
  const promoted: IngredientSearchResult[] = [];
  const reserved: IngredientSearchResult[] = [];
  for (const row of uncarded) {
    if (row.similarity > bestCardLexicalScore) promoted.push(row);
    else reserved.push(row);
  }
  const reserveSlots =
    reserved.length > 0
      ? Math.min(reserved.length, Math.max(1, Math.floor(limit / 4)))
      : 0;
  const maxPromoted = Math.min(promoted.length, limit);
  const topUncarded = promoted.slice(0, maxPromoted);
  const usedIds = new Set(topUncarded.map((r) => r.id));
  const uniqueFused = fused.filter((r) => !usedIds.has(r.id));
  const remainingAfterTop = limit - topUncarded.length;
  const cardBudget = Math.max(0, remainingAfterTop - reserveSlots);
  const keptCards = uniqueFused.slice(
    0,
    Math.min(
      uniqueFused.length,
      Math.max(cardBudget, remainingAfterTop - reserved.length)
    )
  );
  for (const card of keptCards) usedIds.add(card.id);
  const tailUncarded = reserved
    .filter((r) => !usedIds.has(r.id))
    .slice(0, limit - topUncarded.length - keptCards.length);
  return [...topUncarded, ...keptCards, ...tailUncarded];
}

async function rankedResults({
  userId,
  q,
  limit,
  allowLiveEmbedding,
}: IngredientSearchParams): Promise<IngredientSearchResult[]> {
  if (!q) return loadRecentIngredients(userId, limit);

  const [lexical, semantic, uncarded] = await Promise.all([
    lexicalSearch(q, limit),
    semanticSupplement(q, limit, allowLiveEmbedding),
    searchUncardedRows(q, limit, MIN_LEXICAL_SCORE),
  ]);
  const fused =
    semantic.length > 0 ? rrfFuse(lexical, semantic, limit) : lexical;
  const ranked = mergeUncardedHits(
    fused,
    uncarded,
    lexical[0]?.similarity ?? 0,
    limit
  );
  if (ranked.length >= limit) return ranked;
  return backfillWithSubstringMatches(ranked, q, limit);
}
