'use client';

import { useTranslations } from 'next-intl';
import { useMemo } from 'react';
import { InlineRetry } from '@/components/shared/inline-retry/inline-retry';
import { Bone, LegendBones } from '@/components/shared/placeholder/bones';
import { useLoadGate } from '@/components/shared/placeholder/use-load-gate';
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
  const gate = useLoadGate(query.isPending && !failed ? undefined : true, {
    alone: true,
  });
  const meals = useMemo(
    () => mapPersistedMealsToMealEntries(query.data ?? []).reverse(),
    [query.data]
  );

  if (!gate.shown) {
    return (
      <div className="flex flex-col gap-3 py-3" aria-busy="true">
        {[0, 1, 2].map((i) => (
          <div className="flex flex-col gap-3" key={i}>
            <div className="flex h-4 items-center gap-3">
              <span className="h-px flex-1 bg-kallo-border/60" />
              <Bone className="h-2.5 w-12" />
              <span className="h-px flex-1 bg-kallo-border/60" />
            </div>
            <div className="flex flex-col gap-2">
              <div className="flex h-[22px] items-center">
                <Bone className="h-3 w-3/5" />
              </div>
              <Bone className="h-1.5 w-full" />
              <LegendBones className="h-[22px]" kcal="trailing" />
            </div>
          </div>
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
