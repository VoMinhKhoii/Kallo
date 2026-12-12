import type { MealDecompositionWithIds } from '@/lib/ai/pipeline/contracts/decomposition-ids';
import type { MatchedIngredient } from '@/lib/ai/types/matching';
import type {
  IngredientLlmNutrition,
  MealItemNutrition,
  NutritionAdjustment,
} from '@/lib/ai/types/nutrition-adjustment';
import type { BoundedEstimate } from '@/lib/ai/types/nutrition-values';
import { isCookingFatPart } from '@/lib/domain/nutrition/absorbed-oil';
import { resolveIngredientMacros } from './macros/bounded-macros';
import { computeMacroBaseMap } from './macros/macro-base';

export { __testing } from './macros/bounded-macros';
export {
  computeDbScalingGrams,
  computeMacroBaseMap,
} from './macros/macro-base';

import { ingredientGrams } from '@/lib/ai/pipeline/contracts/ingredient-accessors';

export interface RawIngredientMacros {
  ingredientName: string;
  proteinG: BoundedEstimate;
  carbohydrateG: BoundedEstimate;
  fatG: BoundedEstimate;
}

export type RawNutritionAdjustment = {
  mealItems: Array<{
    mealItemId: string;
    mealItemName: string;
    ingredients: Array<RawIngredientMacros & { ingredientId: string }>;
  }>;
};

/** True iff the ingredient carries at least one non-empty prepNote. */
function hasPrepNotes(notes: string[] | undefined): boolean {
  if (!notes || notes.length === 0) return false;
  return notes.some((n) => typeof n === 'string' && n.trim().length > 0);
}

export function reconcileNutritionIds(
  raw: RawNutritionAdjustment,
  decomposition: MealDecompositionWithIds,
  matched: MatchedIngredient[]
): NutritionAdjustment {
  const baseMap = computeMacroBaseMap(decomposition, matched);

  const dishes = new Map(
    decomposition.mealItems.map((item) => [item.mealItemId, item])
  );
  const reconciledMealItems: MealItemNutrition[] = raw.mealItems.map(
    (rawMi) => {
      const decomposedMi = dishes.get(rawMi.mealItemId);
      if (!decomposedMi)
        throw new Error(
          `Meal item ${rawMi.mealItemId} not present in decomposition`
        );
      const parts = new Map(
        decomposedMi.ingredients.map((part) => [part.ingredientId, part])
      );
      const matchedSlots = rawMi.ingredients.map((rawIng) => {
        const { ingredientId } = rawIng;
        const decomposedIng = parts.get(ingredientId);
        if (!decomposedIng)
          throw new Error(
            `Ingredient ${ingredientId} not present in meal item ${rawMi.mealItemId}`
          );
        return {
          rawIng,
          decomposedIng,
          ingredientId,
          base: baseMap.get(ingredientId),
        };
      });
      const siblingOilPresent = matchedSlots.some((slot) =>
        isCookingFatPart(slot.rawIng.ingredientName, slot.base)
      );

      const ingredients: IngredientLlmNutrition[] = matchedSlots.map(
        ({ rawIng, decomposedIng, ingredientId, base }) => {
          const grams = ingredientGrams(decomposedIng);
          const prepNotesPresent = hasPrepNotes(decomposedIng.prepNotes);
          const resolved = resolveIngredientMacros(
            rawIng,
            base,
            grams,
            prepNotesPresent,
            decomposedIng.cookingMethod ?? decomposedMi.cookingMethod ?? null,
            decomposedIng.prepNotes,
            siblingOilPresent
          );
          return {
            ingredientId,
            ingredientName: rawIng.ingredientName,
            ...resolved,
          };
        }
      );

      return {
        mealItemId: decomposedMi.mealItemId,
        mealItemName: rawMi.mealItemName,
        ingredients,
      };
    }
  );

  return { mealItems: reconciledMealItems };
}
