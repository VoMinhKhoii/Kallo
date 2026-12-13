'use client';

import { useMemo } from 'react';
import { useLoggingDay } from '@/hooks/meals/queries/use-logging-day';
import type { NutritionValues } from '@/lib/ai/types/nutrition-values';
import type { IncompleteTotals } from '@/lib/core/types/meal';
import type { LoggingProfile } from '@/lib/domain/logging/types';
import { displayedDayTotals } from '@/lib/domain/meals/rounded-rows';

export function useFeedDay(args: {
  profile: LoggingProfile;
  selectedDate: string;
  isDateNavigationPending: boolean;
}) {
  const { profile, selectedDate, isDateNavigationPending } = args;

  const {
    data: loggingDay,
    isError: isDayError,
    isFetching,
    isLoading,
    refetch: refetchLoggingDay,
  } = useLoggingDay(profile.userId, selectedDate);
  const isDayLoading = isLoading || isDateNavigationPending;
  const isDayRetrying = isFetching && !isLoading;
  const persistedMeals = loggingDay?.persistedMeals ?? [];
  const orderedPersistedMeals = useMemo(
    () =>
      persistedMeals.toSorted((a, b) => a.loggedAt.localeCompare(b.loggedAt)),
    [persistedMeals]
  );
  const pendingConfirmations = loggingDay?.pendingConfirmations ?? [];

  const targets = useMemo(
    () => ({
      calories: profile.calorieTarget,
      protein: profile.proteinTargetG,
      carbs: profile.carbsTargetG,
      fat: profile.fatTargetG,
    }),
    [
      profile.calorieTarget,
      profile.proteinTargetG,
      profile.carbsTargetG,
      profile.fatTargetG,
    ]
  );

  const dailyTotals = useMemo(
    () => displayedDayTotals(persistedMeals),
    [persistedMeals]
  );

  const incompleteTotals = useMemo<IncompleteTotals>(() => {
    const hasGap = (key: keyof NutritionValues) =>
      persistedMeals.some((meal) => meal.nutrition[key] == null);
    return {
      calories: hasGap('caloriesKcal'),
      protein: hasGap('proteinG'),
      carbs: hasGap('carbohydrateG'),
      fat: hasGap('fatG'),
    };
  }, [persistedMeals]);

  return {
    isDayError,
    isDayLoading,
    isDayRetrying,
    refetchLoggingDay,
    markedComplete: loggingDay?.markedComplete ?? false,
    persistedMeals,
    orderedPersistedMeals,
    pendingConfirmations,
    targets,
    dailyTotals,
    incompleteTotals,
  };
}
