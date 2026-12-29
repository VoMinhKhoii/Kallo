import { GOAL_BOUND_DIRECTION } from '@/lib/ai/pipeline/assemble/goal-bounds';
import type { MealItemNutrition } from '@/lib/ai/types/nutrition-adjustment';
import type {
  BoundedEstimate,
  GoalAdjustedNutrient,
} from '@/lib/ai/types/nutrition-values';
import type { MacroBreakdown, MealItem } from '@/lib/core/types/meal';
import type { Goal } from '@/lib/domain/onboarding/types';

// ---------------------------------------------------------------------------
// Call 1: Extract meal item names from partial decomposition JSON
// ---------------------------------------------------------------------------

/**
 * Regex to detect meal item names in streaming decomposition JSON.
 * Meal item names are followed by either `cookingMethod` in the §2 schema or
 * `ingredients` in legacy direct test fixtures. Ingredient names in old
 * fixtures are followed by `estimatedGrams`, so they are ignored.
 *
 * Uses `((?:\\.|[^"\\])*)` to safely match JSON strings with escaped quotes.
 * Hoisted outside the function per js-hoist-regexp rule.
 */
const MEAL_ITEM_NAME_RE =
  /"name"\s*:\s*"((?:\\.|[^"\\])*)"\s*,\s*"(?:cookingMethod|ingredients)"\s*:/g;

export function extractMealItemNameOccurrences(
  accumulated: string,
  emittedCounts: Map<string, number>
): Array<{ name: string; occurrence: number }> {
  const totalCounts = new Map<string, number>();
  const newOccurrences: Array<{ name: string; occurrence: number }> = [];
  MEAL_ITEM_NAME_RE.lastIndex = 0;
  let match = MEAL_ITEM_NAME_RE.exec(accumulated);
  while (match !== null) {
    const name = match[1];
    const occ = (totalCounts.get(name) ?? 0) + 1;
    totalCounts.set(name, occ);
    if (occ > (emittedCounts.get(name) ?? 0)) {
      newOccurrences.push({ name, occurrence: occ });
    }
    match = MEAL_ITEM_NAME_RE.exec(accumulated);
  }
  for (const [name, count] of totalCounts) {
    const prev = emittedCounts.get(name) ?? 0;
    if (count > prev) emittedCounts.set(name, count);
  }
  return newOccurrences;
}

// ---------------------------------------------------------------------------
// Goal-adjusted macro computation for streaming
// ---------------------------------------------------------------------------

/**
 * Apply goal adjustment to a single bounded estimate.
 * Formula: mid + aggression × (goalBound - mid)
 */
function goalAdjustMacro(
  estimate: BoundedEstimate,
  goal: Goal,
  aggression: number,
  nutrient: GoalAdjustedNutrient
): number {
  if (aggression === 0) return estimate.mid;
  const direction = GOAL_BOUND_DIRECTION[goal][nutrient];
  const goalBound = direction === 'high' ? estimate.high : estimate.low;
  return estimate.mid + aggression * (goalBound - estimate.mid);
}

/**
 * Compute a display-ready MealItem from a streamed MealItemNutrition.
 * Sums ingredient macros with goal adjustment applied.
 *
 * @param nutrition - Parsed nutrition data for one meal item from Call 2
 * @param quantity - Total grams for this meal item (from decomposition)
 * @param index - 0-based index of this meal item
 * @param goal - User's fitness goal
 * @param aggression - Goal aggression factor (0-0.8)
 */
export function computeStreamingMealItem(
  nutrition: MealItemNutrition,
  quantity: number,
  index: number,
  goal: Goal,
  aggression: number
): MealItem {
  const macros: MacroBreakdown = { calories: 0, protein: 0, carbs: 0, fat: 0 };

  for (const ing of nutrition.ingredients) {
    macros.calories += goalAdjustMacro(
      ing.caloriesKcal,
      goal,
      aggression,
      'caloriesKcal'
    );
    macros.protein += goalAdjustMacro(
      ing.proteinG,
      goal,
      aggression,
      'proteinG'
    );
    macros.carbs += goalAdjustMacro(
      ing.carbohydrateG,
      goal,
      aggression,
      'carbohydrateG'
    );
    macros.fat += goalAdjustMacro(ing.fatG, goal, aggression, 'fatG');
  }

  return {
    id: `item-${index + 1}`,
    name: nutrition.mealItemName,
    quantity,
    unit: 'g',
    macros: {
      calories: Math.round(macros.calories),
      protein: Math.round(macros.protein),
      carbs: Math.round(macros.carbs),
      fat: Math.round(macros.fat),
    },
  };
}
