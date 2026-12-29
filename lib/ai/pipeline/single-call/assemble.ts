import { computeOverallConfidence } from '@/lib/ai/pipeline/assemble/assemble';
import {
  goalAdjustNutrition,
  sumBoundedNutrition,
  sumDisplayedNutrition,
} from '@/lib/ai/pipeline/assemble/goal-adjustment';
import type { MealDecompositionV2 } from '@/lib/ai/pipeline/contracts/schemas/decomposition-v2';
import {
  holdToTypedCalories,
  markTypedParts,
} from '@/lib/ai/pipeline/grounded/text-checks/typed-facts';
import { alcoholKcalPer100g } from '@/lib/ai/pipeline/resolve/macros/alcohol';
import { riceBowlFor } from '@/lib/ai/portion/data/rice-bowls';
import { resolvePortionsForCallTwo } from '@/lib/ai/portion/ingredient-portion';
import {
  attachVesselToMealItems,
  resolveVesselEnvelope,
} from '@/lib/ai/portion/vessel/envelope';
import type {
  MatchedIngredient,
  UnmatchedIngredient,
} from '@/lib/ai/types/matching';
import {
  type BoundedEstimate,
  type BoundedNutrition,
  NUTRITION_KEYS,
  type NutritionValues,
} from '@/lib/ai/types/nutrition-values';
import type {
  PipelineMealItem,
  PipelineResult,
  ProcessedIngredient,
} from '@/lib/ai/types/result';
import type { UserContext } from '@/lib/ai/types/user-context';
import type { MealItem } from '@/lib/core/types/meal';
import { type ChosenRow, MACROS, rowNumbers } from './rows';
import type { DishEstimate, PartEstimate } from './shape';

export type PartNumbers = Omit<PartEstimate, 'adjusted'>;

const FAT_BAND = 0.1;
const KCAL_PER_G_FAT = 9;
const KCAL_PER_G_ALCOHOL = 7;
const MACRO_KEYS = new Set<keyof NutritionValues>(MACROS.map(([, key]) => key));

const flat = (value: number): BoundedEstimate => ({
  low: value,
  mid: value,
  high: value,
});

export function priceParts(
  estimate: DishEstimate,
  rows: ChosenRow[]
): PartNumbers[] {
  return estimate.parts.map((part, at) => {
    const chosen = rows[at];
    const numbers =
      chosen?.tier === 1 ? rowNumbers(chosen.row, part.grams) : null;
    return numbers ? { grams: part.grams, ...numbers } : { ...part };
  });
}

function macroBounds(
  part: PartNumbers
): Pick<
  BoundedNutrition,
  'caloriesKcal' | 'proteinG' | 'carbohydrateG' | 'fatG'
> {
  const spread = part.f * FAT_BAND;
  return {
    caloriesKcal: {
      low: Math.max(0, part.kcal - KCAL_PER_G_FAT * spread),
      mid: part.kcal,
      high: part.kcal + KCAL_PER_G_FAT * spread,
    },
    proteinG: flat(part.p),
    carbohydrateG: flat(part.c),
    fatG: { low: part.f - spread, mid: part.f, high: part.f + spread },
  };
}

function boundedNutrition(
  part: PartNumbers,
  row: ChosenRow['row']
): BoundedNutrition {
  const micronutrients = Object.fromEntries(
    NUTRITION_KEYS.filter((key) => !MACRO_KEYS.has(key)).map((key) => {
      const per100g = row?.nutrition?.[key];
      return [key, per100g == null ? null : flat((per100g * part.grams) / 100)];
    })
  );
  return { ...micronutrients, ...macroBounds(part) } as BoundedNutrition;
}

function alcoholGrams(part: PartNumbers, row: ChosenRow['row']): number {
  if (!row?.nutrition) return 0;
  const kcalPer100g = alcoholKcalPer100g(row.nutrition, row.info.foodGroupEn);
  return (kcalPer100g * part.grams) / 100 / KCAL_PER_G_ALCOHOL;
}

export function previewMealItem(
  index: number,
  name: string,
  estimate: PartNumbers,
  userContext: Pick<UserContext, 'goal' | 'aggression'>
): MealItem {
  const shown = goalAdjustNutrition(
    boundedNutrition({ ...estimate }, null),
    userContext.goal,
    userContext.aggression
  );
  return {
    id: `item-${index + 1}`,
    name,
    quantity: Math.round(estimate.grams),
    unit: 'g',
    macros: {
      calories: Math.round(shown.caloriesKcal ?? 0),
      protein: Math.round(shown.proteinG ?? 0),
      carbs: Math.round(shown.carbohydrateG ?? 0),
      fat: Math.round(shown.fatG ?? 0),
    },
  };
}

export function assembleSingleCall(args: {
  decomposition: MealDecompositionV2;
  estimates: DishEstimate[];
  rows: ChosenRow[];
  rawInput: string;
  userContext: UserContext;
  vesselEnabled: boolean;
}): PipelineResult {
  const { decomposition, estimates, rows, userContext } = args;
  let next = 0;
  const unmatched: UnmatchedIngredient[] = [];
  const mealItems: PipelineMealItem[] = decomposition.mealItems.map(
    (dish, at) => {
      const dishRows = rows.slice(next, next + dish.ingredients.length);
      next += dish.ingredients.length;
      const parts = priceParts(estimates[at], dishRows);
      const ingredients: ProcessedIngredient[] = dish.ingredients.map(
        (ingredient, part) => {
          const chosen = dishRows[part];
          const row = chosen?.row ?? null;
          const bounded = boundedNutrition(parts[part], row);
          const alcoholG = alcoholGrams(parts[part], row);
          if (!row)
            unmatched.push({
              ingredientName: ingredient.rawName,
              mealContext: args.rawInput,
            });
          return {
            ingredientName: ingredient.rawName,
            foodCompositionId:
              chosen?.tier === 1 ? chosen.row.info.foodCompositionId : null,
            foodGroupEn: row?.info.foodGroupEn,
            estimatedGrams: parts[part].grams,
            rawEquivalentGrams: parts[part].grams,
            cookingMethod: ingredient.cookingMethod ?? dish.cookingMethod,
            userFacingUnit: null,
            matchConfidence: row?.info.similarity ?? null,
            boundedNutrition: bounded,
            displayedNutrition: goalAdjustNutrition(
              bounded,
              userContext.goal,
              userContext.aggression
            ),
            ...(alcoholG > 0 ? { alcoholG } : {}),
          };
        }
      );
      return {
        name: dish.name,
        ingredients,
        boundedNutrition: sumBoundedNutrition(
          ingredients.map((i) => i.boundedNutrition)
        ),
        displayedNutrition: sumDisplayedNutrition(
          ingredients.map((i) => i.displayedNutrition)
        ),
      };
    }
  );
  if (args.vesselEnabled) {
    const riceBowl = riceBowlFor(userContext);
    attachVesselToMealItems(
      mealItems,
      decomposition.mealItems,
      decomposition.mealItems.map((dish, at) =>
        resolveVesselEnvelope(
          dish,
          riceBowl,
          estimates[at].parts.reduce((sum, part) => sum + part.grams, 0)
        )
      )
    );
  }
  const everyPart = mealItems.flatMap((item) => item.ingredients);
  const matched = rows.flatMap(({ row }) =>
    row ? [{ confidence: row.info.confidence } as MatchedIngredient] : []
  );
  const result: PipelineResult = {
    mealItems,
    mealSlot: decomposition.mealSlot,
    confidenceOverall: computeOverallConfidence(matched, unmatched),
    boundedNutrition: sumBoundedNutrition(
      everyPart.map((i) => i.boundedNutrition)
    ),
    displayedNutrition: sumDisplayedNutrition(
      everyPart.map((i) => i.displayedNutrition)
    ),
    unmatchedIngredients: unmatched,
  };
  const portions = resolvePortionsForCallTwo(
    decomposition.mealItems.flatMap((dish) =>
      dish.ingredients.map((ingredient) => ({
        ingredient,
        dishCookingMethod: dish.cookingMethod,
      }))
    ),
    userContext.inputLanguage
  ).resolutions;
  return markTypedParts(
    holdToTypedCalories(result, decomposition.mealItems),
    decomposition,
    portions
  );
}
