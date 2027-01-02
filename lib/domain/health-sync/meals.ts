import 'server-only';
import { and, asc, eq, gte, lt, sql } from 'drizzle-orm';
import {
  NUTRITION_KEYS,
  type NutritionValues,
} from '@/lib/ai/types/nutrition-values';
import { checkFeatureGate } from '@/lib/domain/billing/feature-gate';
import { scopeNutritionForViewer } from '@/lib/domain/nutrition/premium-scope';
import { db } from '@/lib/infra/db/client';
import { meals } from '@/lib/infra/db/schema';

export interface HealthMeal {
  id: string;
  name: string;
  loggedAt: string;
  version: number;
  nutrients: Partial<Record<keyof NutritionValues, number>>;
}

const nutrientColumns = Object.fromEntries(
  NUTRITION_KEYS.map((key) => [key, meals[key]])
) as Pick<typeof meals, keyof NutritionValues>;

export async function loadHealthMeals(
  userId: string,
  range: { from: Date; to: Date }
): Promise<HealthMeal[]> {
  const [gate, rows] = await Promise.all([
    checkFeatureGate({ userId }, 'micronutrients'),
    db
      .select({
        id: meals.id,
        name: sql<string>`left(${meals.rawInput}, 120)`,
        loggedAt: meals.loggedAt,
        updatedAt: meals.updatedAt,
        nutrition: nutrientColumns,
      })
      .from(meals)
      .where(
        and(
          eq(meals.userId, userId),
          gte(meals.loggedAt, range.from),
          lt(meals.loggedAt, range.to)
        )
      )
      .orderBy(asc(meals.loggedAt)),
  ]);

  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    loggedAt: row.loggedAt.toISOString(),
    version: row.updatedAt.getTime(),
    nutrients: Object.fromEntries(
      Object.entries(
        scopeNutritionForViewer(row.nutrition, gate.locked)
      ).filter(([, value]) => value !== null)
    ),
  }));
}
