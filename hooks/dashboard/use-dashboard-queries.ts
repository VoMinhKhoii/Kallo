'use client';

import { useMemo } from 'react';
import { useDailyMeals } from '@/hooks/meals/queries/use-daily-meals';
import { useKeptRead } from '@/hooks/recovery/use-kept-read';
import type { PersistedMeal } from '@/lib/actions/meals/types';
import type { DashboardProfile } from '@/lib/core/types/dashboard';
import {
  buildTodayNutritionData,
  mapPersistedMealsToMealEntries,
} from '@/lib/domain/dashboard/today';
import { useProgressHistory } from './use-progress-history';

const NO_MEALS: PersistedMeal[] = [];

interface UseDashboardQueriesInput {
  todayDate: string;
  profile: DashboardProfile;
}

export function useDashboardQueries({
  todayDate,
  profile,
}: UseDashboardQueriesInput) {
  const progress = useProgressHistory(todayDate);
  const dailyMealsQuery = useDailyMeals(todayDate);
  const today = useKeptRead(dailyMealsQuery, todayDate);
  const reads = [today, progress.weight, progress.heatmap];
  const unavailable = {
    failed: reads.every((read) => read.failed),
    retrying: reads.some((read) => read.retrying),
    retry: () => {
      for (const read of reads) read.retry();
    },
  };
  const persistedMeals = today.data ?? NO_MEALS;

  const todayMeals = useMemo(
    () => mapPersistedMealsToMealEntries(persistedMeals),
    [persistedMeals]
  );
  const todayNutrition = useMemo(
    () => buildTodayNutritionData(persistedMeals, profile),
    [persistedMeals, profile]
  );

  const refresh = () =>
    Promise.allSettled([
      dailyMealsQuery.refetch({ cancelRefetch: false }),
      ...progress.refresh(),
    ]);

  return {
    today,
    progress,
    todayMeals,
    todayNutrition,
    unavailable,
    refresh,
  };
}
