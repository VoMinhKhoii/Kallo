'use client';

import { useMemo, useState } from 'react';
import { useLoggingDay } from '@/hooks/meals/queries/use-logging-day';
import type { NutritionValues } from '@/lib/ai/types/nutrition-values';
import { keptQueryData } from '@/lib/core/errors/kept-query-data';
import type { IncompleteTotals } from '@/lib/core/types/meal';
import type { LoggingProfile } from '@/lib/domain/logging/types';
import { displayedDayTotals } from '@/lib/domain/meals/rounded-rows';

const NO_HIDDEN_MEALS: ReadonlySet<string> = new Set();

export function useSelectedDay(userId: string, selectedDate: string) {
  const dayQuery = useLoggingDay(userId, selectedDate);
  const kept = keptQueryData(dayQuery);
  const isDayPaused = kept.data === undefined && dayQuery.isPaused;
  return {
    dayQuery,
    kept,
    isDayPaused,
    isDayError: kept.failed || isDayPaused,
  };
}

export function useFeedDay(args: {
  profile: LoggingProfile;
  selectedDate: string;
  isDateNavigationPending: boolean;
  hiddenMealIds?: ReadonlySet<string>;
}) {
  const {
    profile,
    selectedDate,
    isDateNavigationPending,
    hiddenMealIds = NO_HIDDEN_MEALS,
  } = args;

  const { dayQuery, kept, isDayPaused, isDayError } = useSelectedDay(
    profile.userId,
    selectedDate
  );
  const loggingDay = kept.data;
  const isDayLoading =
    (loggingDay === undefined && !isDayError) || isDateNavigationPending;
  const [retryingDate, setRetryingDate] = useState<string | null>(null);
  const retryLoggingDay = async () => {
    setRetryingDate(selectedDate);
    try {
      return await dayQuery.refetch({ cancelRefetch: false });
    } finally {
      setRetryingDate((date) => (date === selectedDate ? null : date));
    }
  };
  const dayMeals = loggingDay?.persistedMeals;
  const persistedMeals = useMemo(
    () => (dayMeals ?? []).filter((meal) => !hiddenMealIds.has(meal.id)),
    [dayMeals, hiddenMealIds]
  );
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
    isDayRetrying:
      kept.retrying || (isDayPaused && retryingDate === selectedDate),
    retryLoggingDay,
    markedComplete: loggingDay?.markedComplete ?? false,
    persistedMeals,
    orderedPersistedMeals,
    pendingConfirmations,
    targets,
    dailyTotals,
    incompleteTotals,
  };
}
