import type { IngredientV2MatchResult } from '@/lib/ai/matching/candidate';
import { getCardCatalog } from '@/lib/ai/matching/cards/catalog';
import { createCardEmbeddingPrewarm } from '@/lib/ai/matching/cards/prewarm';
import {
  MATCH_EXPIRED,
  matchCardCandidates,
} from '@/lib/ai/matching/cards/retrieval';
import { cardIndexStatus } from '@/lib/ai/matching/cards/search-index/search-index';
import type { DecomposedIngredientV2 } from '@/lib/ai/pipeline/contracts/schemas/decomposition-v2';
import type { GeminiClient } from '@/lib/ai/provider/provider';
import type { AppDb } from '@/lib/infra/db/client';

export async function matchIngredients(
  ingredients: DecomposedIngredientV2[],
  _dishCookingMethods: Array<string | null>,
  db: AppDb,
  gemini: GeminiClient,
  _legacy: { k: number; concurrency: number },
  opts: { deadlineAt?: number } = {}
): Promise<IngredientV2MatchResult[]> {
  const cards = await matchCardCandidates(ingredients, db, gemini, opts);
  if (cards !== null && cards !== MATCH_EXPIRED) return cards;
  return ingredients.map((_, i) => ({ ingredientIndex: i, candidates: [] }));
}

export function createMatchingPrewarm(
  db: AppDb,
  gemini: GeminiClient,
  signal: AbortSignal
): (accumulated: string) => void {
  const status = cardIndexStatus();
  if (status !== 'loading' && status !== 'ready') {
    void getCardCatalog(db);
    return () => {};
  }
  return createCardEmbeddingPrewarm(gemini, signal);
}
