'use client';

import { useTranslations } from 'next-intl';
import { useMemo } from 'react';
import { InlineRetry } from '@/components/shared/inline-retry/inline-retry';
import { Skeleton } from '@/components/ui/skeleton';
import { useDailyMeals } from '@/hooks/meals/queries/use-daily-meals';
import { useQueryRetry } from '@/hooks/recovery/use-query-retry';
import { mapPersistedMealsToMealEntries } from '@/lib/domain/dashboard/today';
import { DayMealBlock, TimeDivider } from './day-meal-block';

/**
 * The meals logged on one day, oldest first — the order the day was eaten in,
 * which is how a user checks it for a missing meal. Each reads as it does on
 * the logging card, under a rule carrying its time.
 */
export function AwaitingDayMeals({ date }: { date: string }) {
  const t = useTranslations('dashboard');
  const query = useDailyMeals(date);
  const { failed, retrying, retry } = useQueryRetry(query);
  const meals = useMemo(
    () => mapPersistedMealsToMealEntries(query.data ?? []).reverse(),
    [query.data]
  );

  if (query.isPending && !failed) {
    return (
      <div className="flex flex-col gap-3 py-3" aria-busy="true">
        {[0, 1, 2].map((i) => (
          <Skeleton key={i} className="h-12 w-full rounded-xl bg-kallo-hover" />
        ))}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3 py-3">
      {failed && (
        <InlineRetry
          layout="adjacent"
          message={t('adherenceHeatmap.dayDialog.loadError')}
          onRetry={retry}
          isRetrying={retrying}
        />
      )}
      {meals.map((meal) => (
        <div key={meal.id} className="flex flex-col gap-3">
          <TimeDivider loggedAt={meal.loggedAt} />
          <DayMealBlock
            label={meal.label}
            calories={meal.calories}
            grams={{
              protein: meal.proteinG,
              carbohydrate: meal.carbsG,
              fat: meal.fatG,
            }}
          />
        </div>
      ))}
    </div>
  );
}
