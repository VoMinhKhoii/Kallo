import { and, eq, inArray } from 'drizzle-orm';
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
type DbHandle = AppDb | AppTransaction;

export async function hydrateMeals(
  handle: DbHandle,
  mealRows: MealRow[]
): Promise<PersistedMeal[]> {
  if (mealRows.length === 0) return [];

  const mealIds = mealRows.map((m) => m.id);
  const [itemRows, shareRows] = await Promise.all([
    handle.select().from(mealItems).where(inArray(mealItems.mealId, mealIds)),
    handle
      .select({
        mealId: mealShares.mealId,
        id: mealShares.id,
        visibility: mealShares.visibility,
      })
      .from(mealShares)
      .where(inArray(mealShares.mealId, mealIds)),
  ]);

  const itemsByMealId = new Map<string, typeof itemRows>();
  for (const item of itemRows) {
    const existing = itemsByMealId.get(item.mealId) ?? [];
    existing.push(item);
    itemsByMealId.set(item.mealId, existing);
  }

  const shareByMealId = new Map(shareRows.map((s) => [s.mealId, s]));

  return mealRows.map((meal) => {
    const items = itemsByMealId.get(meal.id) ?? [];

    const mealItemGroups = buildMealItemGroupsFromRows(
      items.map((item) => ({
        ...item,
        nutrition: extractNutritionValues(item),
      }))
    );

    const share = shareByMealId.get(meal.id);

    return buildPersistedMeal({
      id: meal.id,
      rawInput: meal.rawInput,
      mealSlot: meal.mealSlot,
      confidenceOverall: meal.confidenceOverall,
      loggedAt: meal.loggedAt.toISOString(),
      nutrition: extractNutritionValues(meal),
      mealItemGroups,
      entryMode: meal.entryMode === 'cheat' ? 'cheat' : 'precise',
      alcoholG: meal.alcoholG ?? null,
      cheatSliders: (meal.cheatSliders as CheatSlidersPersisted | null) ?? null,
      share: share ? { shareId: share.id, visibility: share.visibility } : null,
      portionFactor: meal.portionFactor ?? 1,
    });
  });
}

export async function loadOwnMeal(
  handle: AppTransaction,
  userId: string,
  mealId: string
): Promise<PersistedMeal | null> {
  const mealRows = await handle
    .select()
    .from(meals)
    .where(and(eq(meals.id, mealId), eq(meals.userId, userId)))
    .for('share');
  const [meal] = await hydrateMeals(handle, mealRows);
  return meal ?? null;
}
