/**
 * Stage 2 of the v2 pipeline: turn a decomposition into everything Call 2
 * needs — top-K DB candidates per ingredient, server-resolved portions
 * (Phase-3 ladder), and the Call-2 payload. Pure orchestration glue with no
 * streaming or telemetry entanglement beyond the matching stage log.
 */

import type { IngredientV2MatchResult } from '@/lib/ai/matching/candidate';
import { dropWholeDishRowsFromParts } from '@/lib/ai/matching/rank/part-vs-dish';
import type { StreamedMatching } from '@/lib/ai/matching/streamed-matching';
import type { AnalyzeMealTraceContext } from '@/lib/ai/pipeline/analyze-meal';
import { MATCHING_TIMEOUT_MS } from '@/lib/ai/pipeline/config/stage-timeouts';
import type { MealDecompositionV2 } from '@/lib/ai/pipeline/contracts/schemas/decomposition-v2';
import { withStageLog } from '@/lib/ai/pipeline/telemetry/stage-log';
import { riceBowlFor } from '@/lib/ai/portion/data/rice-bowls';
import { resolvePortionsForCallTwo } from '@/lib/ai/portion/ingredient-portion';
import type { PortionResolution } from '@/lib/ai/portion/types';
import {
  resolveVesselEnvelope,
  type VesselEnvelope,
} from '@/lib/ai/portion/vessel/envelope';
import type { MealItemWithCandidates } from '@/lib/ai/prompts/build/grounded-candidates';
import type { StreamEvent } from '@/lib/ai/streaming/types';
import type { UserContext } from '@/lib/ai/types/user-context';
import { withDeadline } from '@/lib/core/async/with-deadline';

export interface GroundingPreparation {
  matchResults: IngredientV2MatchResult[];
  portionResolutions: PortionResolution[];
  resolvedGramsAnchors: Array<number | null>;
  vesselEnvelopes: Array<VesselEnvelope | null>;
  mealItemsWithCandidates: MealItemWithCandidates[];
}

export async function prepareGrounding(args: {
  decomposition: MealDecompositionV2;
  /** Matching Call 1's stream already started (`streamed-matching`). */
  streamedMatching: StreamedMatching;
  userContext: UserContext;
  traceContext: AnalyzeMealTraceContext | undefined;
  emit: (event: StreamEvent) => void;
  topK: number;
  matchConcurrency: number;
  vesselEnabled: boolean;
}): Promise<GroundingPreparation> {
  const { decomposition, traceContext, emit } = args;
  const flatIngredients = decomposition.mealItems.flatMap((mi) =>
    mi.ingredients.map((ing) => ({
      ingredient: ing,
      dishCookingMethod: mi.cookingMethod,
    }))
  );
  const matchResults: IngredientV2MatchResult[] = await withStageLog(
    traceContext,
    'matching',
    2,
    { ingredientCount: flatIngredients.length },
    async (_ctx) => {
      emit({ type: 'stage', stage: 'matching' });
      const ingredients = flatIngredients.map((f) => f.ingredient);
      const methods = flatIngredients.map((f) => f.dishCookingMethod);
      const legacy = { k: args.topK, concurrency: args.matchConcurrency };
      // Work still to start must finish inside the stage deadline, with a
      // margin for assembling the results; past it, matching leaves an
      // ingredient unmatched rather than fail the meal.
      const matched = await withDeadline(
        args.streamedMatching.match(ingredients, methods, legacy, {
          deadlineAt: Date.now() + MATCHING_TIMEOUT_MS - 750,
        }),
        MATCHING_TIMEOUT_MS
      );
      // Inside the stage, so its log shows the candidates Call 2 sees.
      return dropWholeDishRowsFromParts(decomposition, matched);
    }
  );

  // Portion resolver (Phase 3): a grounded weight becomes a Call-2 ANCHOR;
  // null → LLM estimates; unresolved → Phase-1 clarify. See `resolver.ts`.
  const { resolutions: portionResolutions, anchors: resolvedGramsAnchors } =
    resolvePortionsForCallTwo(flatIngredients, args.userContext.inputLanguage);

  const riceBowl = riceBowlFor(args.userContext);
  const vesselEnvelopes = decomposition.mealItems.map((mealItem) =>
    args.vesselEnabled ? resolveVesselEnvelope(mealItem, riceBowl) : null
  );
  const mealItemsWithCandidates: MealItemWithCandidates[] = buildCallTwoPayload(
    decomposition,
    matchResults,
    resolvedGramsAnchors,
    vesselEnvelopes
  );
  return {
    matchResults,
    portionResolutions,
    resolvedGramsAnchors,
    vesselEnvelopes,
    mealItemsWithCandidates,
  };
}

/** Build the per-meal-item payload for the grounded-estimation prompt.
 *
 * `matchResults` is built in flat-ingredient order by `matchIngredients`
 * (one entry per ingredient with `ingredientIndex === position`), so direct
 * indexing is correct and avoids an O(N²) scan.
 */
export function buildCallTwoPayload(
  decomposition: MealDecompositionV2,
  matchResults: IngredientV2MatchResult[],
  /**
   * Server-resolved portion grams per flat ingredient (Phase 3). When present
   * and > 0, becomes the Call-2 ANCHOR so the LLM does not re-estimate weight.
   * Indexed in the same flat order as `matchResults`.
   */
  resolvedGramsByFlatIdx?: Array<number | null>,
  vesselEnvelopes?: Array<VesselEnvelope | null>
): MealItemWithCandidates[] {
  let flatIdx = 0;
  return decomposition.mealItems.map((mi, mealItemIndex) => ({
    mealItem: mi,
    vesselEnvelope: vesselEnvelopes?.[mealItemIndex] ?? null,
    ingredients: mi.ingredients.map((ing) => {
      const matchResult = matchResults[flatIdx];
      const anchor = resolvedGramsByFlatIdx?.[flatIdx] ?? null;
      flatIdx++;
      const candidates = (matchResult?.candidates ?? []).map((c, i) => ({
        id: `c${i + 1}`,
        similarity: c.prompt.score,
        dbName: c.prompt.name,
        dbNameEn: c.prompt.nameEn,
        dbState: c.info.state,
        source: c.info.source ?? ('fao' as const),
        per100gKcal: c.nutrition?.caloriesKcal ?? null,
        per100gProteinG: c.nutrition?.proteinG ?? null,
        per100gCarbohydrateG: c.nutrition?.carbohydrateG ?? null,
        per100gFatG: c.nutrition?.fatG ?? null,
        inediblePct: c.inediblePct,
      }));
      return { ingredient: ing, candidates, resolvedGramsAnchor: anchor };
    }),
  }));
}
