import type { IngredientV2MatchResult } from '@/lib/ai/matching/candidate';
import {
  createCompactIdSequence,
  isCompactPipelineId,
} from '@/lib/ai/pipeline/contracts/compact-id';
import type {
  DecomposedIngredientWithId,
  MealDecompositionWithIds,
} from '@/lib/ai/pipeline/contracts/decomposition-ids';
import type { MealDecompositionV2 } from '@/lib/ai/pipeline/contracts/schemas/decomposition-v2';
import type { GroundedEstimation } from '@/lib/ai/pipeline/contracts/schemas/grounded-estimation';
import type { PortionResolution } from '@/lib/ai/portion/types';
import type {
  MatchedIngredient,
  UnmatchedIngredient,
} from '@/lib/ai/types/matching';
import type { RawNutritionAdjustment } from './macro-resolution';
import type {
  CarvedOutIngredient,
  PlausibilityPerIngredient,
  ResolvedMeal,
  VerdictPerIngredient,
} from './output';
import { resolveIngredient } from './resolve-ingredient';
import { pairIngredientsWithGrounded } from './verdicts';

export function resolveGroundedMeal(args: {
  v2: MealDecompositionV2;
  matches: IngredientV2MatchResult[];
  grounded: GroundedEstimation;
  mealContext: string;
  preMintedMealItemIds?: Map<string, string>;
  portionResolutions?: PortionResolution[];
}): ResolvedMeal {
  const {
    v2,
    matches,
    grounded,
    mealContext,
    preMintedMealItemIds,
    portionResolutions,
  } = args;

  const paired = pairIngredientsWithGrounded(v2, grounded);
  const matchByIndex = new Map<number, IngredientV2MatchResult>();
  for (const m of matches) matchByIndex.set(m.ingredientIndex, m);

  const verdicts: VerdictPerIngredient[] = [];
  const mealItems: MealDecompositionWithIds['mealItems'] = [];
  const matched: MatchedIngredient[] = [];
  const plausibility: PlausibilityPerIngredient[] = [];
  const sequence = createCompactIdSequence();
  const seen = new Set<string>();
  const occurrences = new Map<string, number>();
  const unmatched: UnmatchedIngredient[] = [];
  // `activeIngredientCount` can only be known once the whole item has been
  // walked (an explicit zero is discovered per ingredient), so the entries are
  // collected without it and the denominator is filled in below.
  const carvedOutPartial: Omit<CarvedOutIngredient, 'activeIngredientCount'>[] =
    [];
  const explicitZerosByMealItemIdx = new Map<number, number>();
  const rawMealItems: RawNutritionAdjustment['mealItems'] = [];
  let flatIngredientIdx = 0;

  v2.mealItems.forEach((mi, mealItemIdx) => {
    const occurrence = (occurrences.get(mi.name) ?? 0) + 1;
    occurrences.set(mi.name, occurrence);
    const minted = preMintedMealItemIds?.get(`${mi.name}::${occurrence}`);
    const mealItemId =
      isCompactPipelineId(minted) && !seen.has(minted)
        ? minted
        : sequence.nextMealItemId(seen);
    seen.add(mealItemId);
    const ingredients: DecomposedIngredientWithId[] = [];
    const rawIngs: RawNutritionAdjustment['mealItems'][number]['ingredients'] =
      [];

    mi.ingredients.forEach((ing, ingredientIdx) => {
      const ingredientId = sequence.nextIngredientId();
      const resolved = resolveIngredient({
        ingredient: ing,
        mealItem: mi,
        mealItemIdx,
        ingredientIdx,
        ground: paired[flatIngredientIdx].ground,
        matchResult: matchByIndex.get(flatIngredientIdx),
        portion: portionResolutions?.[flatIngredientIdx],
        mealContext,
      });

      verdicts.push(resolved.verdict);
      plausibility.push({ ...resolved.plausibility, ingredientId });
      ingredients.push({ ...resolved.ingredient, ingredientId });
      if (resolved.carveOut?.kind === 'explicit_zero') {
        explicitZerosByMealItemIdx.set(
          mealItemIdx,
          (explicitZerosByMealItemIdx.get(mealItemIdx) ?? 0) + 1
        );
      } else if (resolved.carveOut?.kind === 'withheld') {
        carvedOutPartial.push(resolved.carveOut.entry);
      }
      if (resolved.matched) {
        matched.push({ ...resolved.matched, ingredientId });
      }
      if (resolved.unmatched) unmatched.push(resolved.unmatched);
      if (resolved.rawMacros)
        rawIngs.push({ ...resolved.rawMacros, ingredientId });

      flatIngredientIdx++;
    });

    mealItems.push({
      mealItemId,
      name: mi.name,
      cookingMethod: mi.cookingMethod,
      cuisineNote: mi.cuisineNote,
      ingredients,
    });
    if (rawIngs.length > 0) {
      rawMealItems.push({
        mealItemId,
        mealItemName: mi.name,
        ingredients: rawIngs,
      });
    }
  });

  const rawNutrition: RawNutritionAdjustment = { mealItems: rawMealItems };

  const carvedOut: CarvedOutIngredient[] = carvedOutPartial.map((c) => ({
    ...c,
    activeIngredientCount:
      v2.mealItems[c.mealItemIdx].ingredients.length -
      (explicitZerosByMealItemIdx.get(c.mealItemIdx) ?? 0),
  }));

  return {
    decomposition: { isFood: v2.isFood, mealSlot: v2.mealSlot, mealItems },
    matched,
    unmatched,
    rawNutrition,
    verdicts,
    plausibility,
    carvedOut,
  };
}
