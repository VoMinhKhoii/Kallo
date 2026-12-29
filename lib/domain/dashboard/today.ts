import type { PersistedMeal } from '@/lib/actions/meals/types';
import type { MealEntry, NutritionData } from '@/lib/core/types/dashboard';
import { displayedDayTotals } from '@/lib/domain/meals/rounded-rows';

export interface DashboardTodayTargets {
  calorieTarget: number;
  proteinTargetG: number;
  carbsTargetG: number;
  fatTargetG: number;
}

function roundNutritionValue(value: number | null): number {
  return Math.round(value ?? 0);
}

export function getTodayDateString(now: Date = new Date()): string {
  const yyyy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');

  return `${yyyy}-${mm}-${dd}`;
}

export function mapPersistedMealsToMealEntries(
  meals: PersistedMeal[]
): MealEntry[] {
  return meals.map((meal) => ({
    id: meal.id,
    label: meal.rawInput,
    calories: roundNutritionValue(meal.nutrition.caloriesKcal),
    loggedAt: meal.loggedAt,
    // Passed through unrounded and un-defaulted: the row needs to tell a meal
    // with no fat from a legacy meal whose macros were never resolved, and
    // `?? 0` erases that difference.
    proteinG: meal.nutrition.proteinG,
    carbsG: meal.nutrition.carbohydrateG,
    fatG: meal.nutrition.fatG,
  }));
}

export function buildTodayNutritionData(
  meals: PersistedMeal[],
  targets: DashboardTodayTargets
): NutritionData {
  const totals = displayedDayTotals(meals);

  return {
    calories: {
      current: totals.calories,
      target: targets.calorieTarget,
    },
    protein: {
      current: totals.protein,
      target: targets.proteinTargetG,
    },
    carbs: {
      current: totals.carbs,
      target: targets.carbsTargetG,
    },
    fat: {
      current: totals.fat,
      target: targets.fatTargetG,
    },
  };
}
