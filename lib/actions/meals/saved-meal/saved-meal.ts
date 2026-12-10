import { and, eq } from 'drizzle-orm';
import {
  buildMealItemGroupsFromRows,
  buildPersistedMeal,
  extractNutritionValues,
} from '@/lib/actions/logging/persisted-meal';
import type { PersistedMeal } from '@/lib/actions/meals/types';
import type { CheatSlidersPersisted } from '@/lib/core/types/cheat';
import type { AppDb, AppTransaction } from '@/lib/infra/db/client';
import { mealItems, mealShares, meals } from '@/lib/infra/db/schema';

type MealRow = typeof meals.$inferSelect;
type MealItemRow = typeof mealItems.$inferSelect;
type MealShareRow = Pick<typeof mealShares.$inferSelect, 'id' | 'visibility'>;

export function persistedMealFromRows(
  meal: MealRow,
  items: MealItemRow[],
  share: MealShareRow | undefined
): PersistedMeal {
  return buildPersistedMeal({
    id: meal.id,
    rawInput: meal.rawInput,
    mealSlot: meal.mealSlot,
    confidenceOverall: meal.confidenceOverall,
    loggedAt: meal.loggedAt.toISOString(),
    nutrition: extractNutritionValues(meal),
    mealItemGroups: buildMealItemGroupsFromRows(
      items.map((item) => ({
        ...item,
        nutrition: extractNutritionValues(item),
      }))
    ),
    entryMode: meal.entryMode === 'cheat' ? 'cheat' : 'precise',
    alcoholG: meal.alcoholG ?? null,
    cheatSliders: (meal.cheatSliders as CheatSlidersPersisted | null) ?? null,
    share: share ? { shareId: share.id, visibility: share.visibility } : null,
    portionFactor: meal.portionFactor ?? 1,
  });
}

export async function loadOwnMeal(
  handle: AppDb | AppTransaction,
  userId: string,
  mealId: string
): Promise<PersistedMeal | null> {
  const [meal] = await handle
    .select()
    .from(meals)
    .where(and(eq(meals.id, mealId), eq(meals.userId, userId)))
    .limit(1);
  if (!meal) return null;

  const items = await handle
    .select()
    .from(mealItems)
    .where(eq(mealItems.mealId, mealId));
  const [share] = await handle
    .select({ id: mealShares.id, visibility: mealShares.visibility })
    .from(mealShares)
    .where(eq(mealShares.mealId, mealId))
    .limit(1);

  return persistedMealFromRows(meal, items, share);
}
