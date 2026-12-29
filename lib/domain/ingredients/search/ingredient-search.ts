// The public entry for deterministic ingredient search: the one function
// `GET /api/v1/ingredients/search` calls. Everything else in this folder is
// folder-private — the retrieval arms, the fusion, and the row parsers.

import type { IngredientSearchResult } from '@/lib/domain/logging/manual-logging';
import { attachCardDisplay } from './card-enrichment';
import { lexicalSearch, MIN_LEXICAL_SCORE } from './lexical-search';
import { loadRecentIngredients } from './recent-ingredients';
import { mergeUncardedHits, rrfFuse } from './rrf-fusion';
import { semanticSupplement } from './semantic-search';
import { backfillWithSubstringMatches } from './substring-backfill';
import { searchUncardedRows } from './uncarded-search';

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

async function rankedResults({
  userId,
  q,
  limit,
  allowLiveEmbedding,
}: IngredientSearchParams): Promise<IngredientSearchResult[]> {
  const normalizedQ = q.normalize('NFC').trim();
  if (!normalizedQ) return loadRecentIngredients(userId, limit);

  const [lexical, semantic, uncarded] = await Promise.all([
    lexicalSearch(normalizedQ, limit),
    semanticSupplement(normalizedQ, limit, allowLiveEmbedding),
    searchUncardedRows(normalizedQ, limit, MIN_LEXICAL_SCORE),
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
  return backfillWithSubstringMatches(ranked, normalizedQ, limit);
}
