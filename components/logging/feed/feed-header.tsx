'use client';

import { MacroSummarySkeleton } from '@/components/logging/feed/feed-day-states';
import { MacroSummary } from '@/components/logging/feed/macro-summary';
import { PartialDayNotice } from '@/components/logging/feed/partial-day/partial-day-notice';
import type { IncompleteTotals, MacroBreakdown } from '@/lib/core/types/meal';
import type { Goal } from '@/lib/domain/onboarding/types';

interface FeedHeaderProps {
  date: string | undefined;
  isDayLoading: boolean;
  isDayError: boolean;
  incompleteTotals: IncompleteTotals;
  dailyTotals: MacroBreakdown;
  targets: MacroBreakdown;
  showPartialDayNotice: boolean;
  calorieTarget: number;
  goal: Goal | null;
  onMarkDayComplete: () => void;
  isMarkingDayComplete: boolean;
}

/** The day's macro-summary strip plus the past-day "partial day" notice. */
export function FeedHeader({
  date,
  isDayLoading,
  isDayError,
  incompleteTotals,
  dailyTotals,
  targets,
  showPartialDayNotice,
  calorieTarget,
  goal,
  onMarkDayComplete,
  isMarkingDayComplete,
}: FeedHeaderProps) {
  return (
    <>
      <div
        className="shrink-0 bg-kallo-surface px-3 pt-3 pb-2 sm:px-6 sm:pt-4 sm:pb-3 dark:bg-transparent"
        data-testid="macro-summary-region"
      >
        {/* The size container the loading placeholder reads its height from
            (feed-day-states), so it matches the strip at this width. */}
        <div className="@container mx-auto max-w-3xl">
          {isDayLoading ? (
            <MacroSummarySkeleton />
          ) : isDayError ? null : (
            <MacroSummary
              goal={goal}
              incomplete={incompleteTotals}
              targets={targets}
              totals={dailyTotals}
            />
          )}
        </div>
      </div>

      {showPartialDayNotice && (
        <div className="shrink-0 px-3 pb-2 sm:px-6">
          <div className="mx-auto max-w-3xl">
            <PartialDayNotice
              key={date}
              calories={dailyTotals.calories}
              isMarkingComplete={isMarkingDayComplete}
              onMarkComplete={onMarkDayComplete}
              target={calorieTarget}
            />
          </div>
        </div>
      )}
    </>
  );
}
