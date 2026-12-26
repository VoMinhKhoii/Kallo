import { and, eq, gt, gte, lt, lte, sql } from 'drizzle-orm';
import { db } from '@/lib/infra/db/client';
import {
  dayCompletionMarks,
  ingredientSources,
  mealItems,
  meals,
  vietnameseFoodComposition,
} from '@/lib/infra/db/schema';
import { localDateSqlExpression } from '../../pattern/date-range';

interface OverviewQueryArgs {
  userId: string;
  startDate: string;
  endDate: string;
  startAt: Date;
  exclusiveEndAt: Date;
  timezoneOffset: number | null;
}

export interface OverviewMealItemRow {
  localDate: string;
  calories: number;
  proteinG: number | null;
  carbohydrateG: number | null;
  fatG: number | null;
  fiberG: number | null;
  sourceCode: string | null;
  typeEn: string | null;
  typeVn: string | null;
  calciumMg: number | null;
  ironMg: number | null;
  vitaminCMg: number | null;
  phosphorusMg: number | null;
  vitaminB1Mg: number | null;
  vitaminB2Mg: number | null;
  vitaminPpMg: number | null;
  vitaminAMcg: number | null;
  betaCaroteneMcg: number | null;
  sodiumMg: number | null;
  magnesiumMg: number | null;
  potassiumMg: number | null;
  zincMg: number | null;
  copperMcg: number | null;
  manganeseMg: number | null;
  vitaminB12Mcg: number | null;
  vitaminB9Mcg: number | null;
  vitaminB5Mg: number | null;
  vitaminB6Mg: number | null;
  vitaminEMg: number | null;
  vitaminKMcg: number | null;
}

const NUTRITION = {
  caloriesKcal: ownNutrition('caloriesKcal'),
  proteinG: ownNutrition('proteinG'),
  carbohydrateG: ownNutrition('carbohydrateG'),
  fatG: ownNutrition('fatG'),
  fiberG: ownNutrition('fiberG'),
};

function ownNutrition(
  column: 'caloriesKcal' | 'proteinG' | 'carbohydrateG' | 'fatG' | 'fiberG'
) {
  return sql<
    number | null
  >`case when ${mealItems.id} is null then ${meals[column]} else ${mealItems[column]} end`.mapWith(
    mealItems[column]
  );
}

function getLocalDateSql(timezoneOffset: number | null) {
  return localDateSqlExpression(meals.loggedAt, timezoneOffset);
}

function getOverviewWhere({
  userId,
  startDate,
  endDate,
  startAt,
  exclusiveEndAt,
  timezoneOffset,
}: OverviewQueryArgs) {
  const localDate = getLocalDateSql(timezoneOffset);

  return {
    localDate,
    where: and(
      eq(meals.userId, userId),
      gte(meals.loggedAt, startAt),
      lt(meals.loggedAt, exclusiveEndAt),
      gte(localDate, startDate),
      lte(localDate, endDate)
    ),
  };
}

export async function countLoggedDaysLast30(
  args: OverviewQueryArgs
): Promise<number> {
  const localDate = getLocalDateSql(args.timezoneOffset);
  const [row] = await db
    .select({ count: sql<number>`count(distinct ${localDate})::int` })
    .from(meals)
    .leftJoin(mealItems, eq(mealItems.mealId, meals.id))
    .where(
      and(
        eq(meals.userId, args.userId),
        gt(NUTRITION.caloriesKcal, 0),
        gte(meals.loggedAt, args.startAt),
        lt(meals.loggedAt, args.exclusiveEndAt),
        gte(localDate, args.startDate),
        lte(localDate, args.endDate)
      )
    );

  return Number(row?.count ?? 0);
}

/** One row per logged day: the day and its total calories. */
export interface DailyCalorieTotal {
  date: string;
  calories: number;
}

/**
 * Per-day calorie totals for a window — an aggregate, not the item rows.
 *
 * The previous-period comparison only needs each day's calories to score both
 * day scopes, so it groups in SQL rather than pulling every meal item with its
 * twenty-odd nutrient columns and summing them in JS. Same index and predicate
 * as `fetchOverviewRows`, a fraction of the rows and one column.
 */
export async function fetchDailyCalorieTotals(
  args: OverviewQueryArgs
): Promise<DailyCalorieTotal[]> {
  const { localDate, where } = getOverviewWhere(args);

  const rows = await db
    .select({
      date: localDate,
      calories: sql<number>`sum(coalesce(${NUTRITION.caloriesKcal}, 0))::float8`,
    })
    .from(meals)
    .leftJoin(mealItems, eq(mealItems.mealId, meals.id))
    .where(where)
    .groupBy(localDate);

  return rows.map((row) => ({
    date: row.date,
    calories: Number(row.calories),
  }));
}

export async function fetchOverviewRows(
  args: OverviewQueryArgs
): Promise<OverviewMealItemRow[]> {
  const { localDate, where } = getOverviewWhere(args);

  return db
    .select({
      localDate,
      // mealItems.caloriesKcal is `mode: 'number'` on the column, but Drizzle
      // does NOT propagate that mode through raw `sql\`\`` wrappers — the
      // result type is a string at runtime. Cast to float8 in SQL so the
      // downstream `+` arithmetic in groupDailyValues / sumRows is numeric,
      // not string concatenation.
      calories: sql<number>`(coalesce(${NUTRITION.caloriesKcal}, 0))::float8`,
      proteinG: NUTRITION.proteinG,
      carbohydrateG: NUTRITION.carbohydrateG,
      fatG: NUTRITION.fatG,
      fiberG: NUTRITION.fiberG,
      sourceCode: ingredientSources.code,
      typeEn: vietnameseFoodComposition.typeEn,
      typeVn: vietnameseFoodComposition.typeVn,
      calciumMg: mealItems.calciumMg,
      ironMg: mealItems.ironMg,
      vitaminCMg: mealItems.vitaminCMg,
      phosphorusMg: mealItems.phosphorusMg,
      vitaminB1Mg: mealItems.vitaminB1Mg,
      vitaminB2Mg: mealItems.vitaminB2Mg,
      vitaminPpMg: mealItems.vitaminPpMg,
      vitaminAMcg: mealItems.vitaminAMcg,
      betaCaroteneMcg: mealItems.betaCaroteneMcg,
      sodiumMg: mealItems.sodiumMg,
      magnesiumMg: mealItems.magnesiumMg,
      potassiumMg: mealItems.potassiumMg,
      zincMg: mealItems.zincMg,
      copperMcg: mealItems.copperMcg,
      manganeseMg: mealItems.manganeseMg,
      vitaminB12Mcg: mealItems.vitaminB12Mcg,
      vitaminB9Mcg: mealItems.vitaminB9Mcg,
      vitaminB5Mg: mealItems.vitaminB5Mg,
      vitaminB6Mg: mealItems.vitaminB6Mg,
      vitaminEMg: mealItems.vitaminEMg,
      vitaminKMcg: mealItems.vitaminKMcg,
    })
    .from(meals)
    .leftJoin(mealItems, eq(mealItems.mealId, meals.id))
    .leftJoin(
      vietnameseFoodComposition,
      eq(mealItems.foodCompositionId, vietnameseFoodComposition.id)
    )
    .leftJoin(
      ingredientSources,
      eq(vietnameseFoodComposition.sourceId, ingredientSources.id)
    )
    .where(where);
}

/**
 * Local dates in `[startDate, endDate]` the user attested were fully logged.
 *
 * Lives here rather than inline in `get-overview.ts` because this module IS the
 * DB seam for the overview: everything that touches the database goes through
 * it, which is what lets the action's tests run without a connection.
 */
export async function fetchDayCompletionMarks(
  userId: string,
  startDate: string,
  endDate: string
): Promise<string[]> {
  const rows = await db
    .select({ localDate: dayCompletionMarks.localDate })
    .from(dayCompletionMarks)
    .where(
      and(
        eq(dayCompletionMarks.userId, userId),
        gte(dayCompletionMarks.localDate, startDate),
        lte(dayCompletionMarks.localDate, endDate)
      )
    );
  return rows.map((row) => row.localDate);
}
