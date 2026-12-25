'use client';

import { useQuery } from '@tanstack/react-query';
import { useCallback, useMemo } from 'react';
import { useDailyMeals } from '@/hooks/meals/queries/use-daily-meals';
import { useKeptRead } from '@/hooks/recovery/use-kept-read';
import { useRegional } from '@/hooks/regional/use-regional';
import { useWeightSummary } from '@/hooks/weight/use-weight-summary';
import type { PersistedMeal } from '@/lib/actions/meals/types';
import { keepReadablePrevious } from '@/lib/core/errors/kept-query-data';
import type {
  DashboardProfile,
  HeatmapData,
  HeatmapRange,
  TimeRange,
} from '@/lib/core/types/dashboard';
import { fetchCalorieAdherenceHeatmap } from '@/lib/domain/dashboard/dashboard-client';
import { startHeatmapWeeksOn } from '@/lib/domain/dashboard/heatmap-weeks';
import {
  buildTodayNutritionData,
  mapPersistedMealsToMealEntries,
} from '@/lib/domain/dashboard/today';

const NO_MEALS: PersistedMeal[] = [];

interface UseDashboardQueriesInput {
  todayDate: string;
  profile: DashboardProfile;
  weightRange: TimeRange;
  heatmapRange: HeatmapRange;
  hasMeasuredHeatmap: boolean;
}

export function useDashboardQueries({
  todayDate,
  profile,
  weightRange,
  heatmapRange,
  hasMeasuredHeatmap,
}: UseDashboardQueriesInput) {
  const { weekStart } = useRegional();
  const weightSummaryQuery = useWeightSummary(weightRange);
  const heatmapQuery = useQuery({
    queryKey: ['dashboard', 'heatmapData', heatmapRange],
    queryFn: () => {
      const timezoneOffset = new Date().getTimezoneOffset();

      return fetchCalorieAdherenceHeatmap({
        range: heatmapRange,
        timezoneOffset,
      });
    },
    select: useCallback(
      (data: HeatmapData) => startHeatmapWeeksOn(data, weekStart),
      [weekStart]
    ),
    enabled: hasMeasuredHeatmap,
    staleTime: 60_000,
    placeholderData: keepReadablePrevious,
  });
  const dailyMealsQuery = useDailyMeals(todayDate);
  const today = useKeptRead(dailyMealsQuery, todayDate);
  const weight = useKeptRead(weightSummaryQuery, weightRange);
  const heatmap = useKeptRead(heatmapQuery, heatmapRange);
  const reads = [today, weight, heatmap];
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
      weightSummaryQuery.refetch({ cancelRefetch: false }),
      ...(hasMeasuredHeatmap
        ? [heatmapQuery.refetch({ cancelRefetch: false })]
        : []),
    ]);

  return {
    today,
    weight,
    heatmap,
    todayMeals,
    todayNutrition,
    unavailable,
    refresh,
  };
}
