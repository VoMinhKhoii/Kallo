import { matchCardCandidates } from '@/lib/ai/matching/cards/retrieval';
import type { ensureIdsOnDecomposition } from '@/lib/ai/pipeline/contracts/decomposition-ids';
import {
  ingredientDisplayName,
  ingredientCanonicalName as ingredientSearchName,
} from '@/lib/ai/pipeline/contracts/ingredient-accessors';
import type { GeminiClient } from '@/lib/ai/provider/provider';
import type {
  MatchedIngredient,
  UnmatchedIngredient,
} from '@/lib/ai/types/matching';
import { db } from '@/lib/infra/db/client';

import { pickMacros } from './debug-shared';

export async function runDbLookupDebugStep({
  gemini,
  decomposition,
}: {
  gemini: GeminiClient;
  decomposition: ReturnType<typeof ensureIdsOnDecomposition> | null;
}) {
  const matched: MatchedIngredient[] = [];
  const unmatched: UnmatchedIngredient[] = [];
  const s2Start = Date.now();
  const step2: Record<string, unknown> = {
    queries: [],
    matched: [],
    unmatched: [],
    durationMs: 0,
    error: null,
  };

  try {
    if (!decomposition || !decomposition.isFood) {
      step2.error = 'Skipped: no valid decomposition from step 1';
    } else {
      const flat = decomposition.mealItems.flatMap((mealItem) =>
        mealItem.ingredients.map((ingredient) => ({
          mealItem,
          ingredient,
          displayName: ingredientDisplayName(ingredient),
          searchName: ingredientSearchName(ingredient),
        }))
      );
      const cardResults = await matchCardCandidates(
        flat.map((item) => ({
          rawName: item.displayName,
          canonicalName: item.searchName,
        })),
        db,
        gemini
      );
      const resolved = Array.isArray(cardResults) ? cardResults : [];
      const queries: Record<string, unknown>[] = [];

      flat.forEach((item, index) => {
        const result = resolved[index];
        const top = result?.candidates[0];
        const q: Record<string, unknown> = {
          ingredientName: item.displayName,
          canonicalName: item.searchName,
          searchMethod: top ? top.info.matchType : 'none',
          candidates: (result?.candidates ?? []).map((c) => ({
            id: c.info.foodCompositionId,
            name: c.info.matchedName,
            similarity: c.info.similarity,
            matchType: c.info.matchType,
          })),
          selectedMatch: top
            ? {
                id: top.info.foodCompositionId,
                name: top.info.matchedName,
                similarity: top.info.similarity,
                confidence: top.info.confidence,
                nutritionPer100g: pickMacros(top.nutrition),
                dbState: top.info.state,
              }
            : null,
          matchStatus: top
            ? top.info.confidence === 'low'
              ? 'low_confidence'
              : 'hit'
            : 'miss',
        };

        if (top?.nutrition) {
          matched.push({
            ingredientName: item.displayName,
            ingredientId: item.ingredient.ingredientId,
            foodCompositionId: top.info.foodCompositionId,
            matchedName: top.info.matchedName,
            similarity: top.info.similarity,
            confidence: top.info.confidence,
            nutritionPer100g: top.nutrition,
            dbState: top.info.state,
          });
        } else {
          unmatched.push({
            ingredientName: item.displayName,
            mealContext: item.mealItem.name,
          });
        }

        queries.push(q);
      });

      step2.queries = queries;
      step2.matched = matched;
      step2.unmatched = unmatched;
    }
  } catch (err) {
    step2.error = err instanceof Error ? err.message : String(err);
  }

  step2.durationMs = Date.now() - s2Start;
  return { step2, matched, unmatched };
}
