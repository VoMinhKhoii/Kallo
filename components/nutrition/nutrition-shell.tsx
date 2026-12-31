'use client';

import { MotionConfig } from 'motion/react';
import { useTranslations } from 'next-intl';
import { useCallback, useMemo, useState } from 'react';
import { BoneAge } from '@/components/shared/placeholder/load-swap';
import { useLoadGate } from '@/components/shared/placeholder/use-load-gate';
import { useRegional } from '@/hooks/regional/use-regional';
import { buildNutritionView } from '@/lib/domain/nutrition/bucket-detail';
import { resolveInitialRange } from '@/lib/domain/nutrition/pattern/summary';
import type {
  NutritionDayScope,
  NutritionRangeInput,
} from '@/lib/domain/nutrition/types';
import { NutritionSkeleton } from './nutrition-skeleton';
import { DayScopeSwitch } from './sections/day-scope-switch';
import { DaySummary } from './sections/day-summary';
import { findTodayIndex, localIsoDate } from './sections/macro-trend-utils';
import { NutrientSection } from './sections/nutrient-section';
import { NutritionHeader } from './sections/nutrition-header';
import { SourceAttribution } from './sections/source-attribution';
import { EmptyState } from './states/empty-state';
import { InlineError } from './states/inline-error';
import { useNutritionOverview } from './use-nutrition-overview';
import { useNutritionShellEffects } from './use-nutrition-shell-effects';

function getTimezoneOffset(): number | null {
  if (typeof window === 'undefined') return null;
  return new Date().getTimezoneOffset();
}

export function NutritionShell() {
  const t = useTranslations('nutrition');
  const regional = useRegional();
  const timezoneOffset = useMemo(() => getTimezoneOffset(), []);
  const [range, setRange] = useState<NutritionRangeInput>('auto');
  const [dayScope, setDayScope] = useState<NutritionDayScope>('complete');
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
  const clearSelection = useCallback(() => setSelectedIndex(null), []);
  const [weekStart, setWeekStart] = useState(regional.weekStart);
  if (weekStart !== regional.weekStart) {
    setWeekStart(regional.weekStart);
    setSelectedIndex(null);
  }
  const today = useMemo(() => localIsoDate(), []);
  const initialRange = resolveInitialRange();
  const selectedRange = range === 'auto' ? initialRange : range;
  const changeRange = (next: NutritionRangeInput) => {
    setRange(next === initialRange ? 'auto' : next);
    setSelectedIndex(null);
  };

  const overviewQuery = useNutritionOverview(range, dayScope, timezoneOffset);
  const { isError, error, overview, refreshFailed } = overviewQuery;
  const gate = useLoadGate(overviewQuery.isLoading ? undefined : true);

  useNutritionShellEffects({
    selectedIndex,
    clearSelection,
    isError,
    error,
    refreshFailed,
    errorToast: t('errors.refreshError'),
  });

  if (!gate.shown) {
    return (
      <BoneAge ms={gate.age}>
        <NutritionSkeleton range={selectedRange} />
      </BoneAge>
    );
  }

  if (!overview) {
    return (
      <main className="flex min-h-0 flex-1 flex-col">
        <div className="shrink-0 px-4 pt-4 sm:px-6 lg:px-8">
          <div className="mx-auto mb-3 w-full max-w-2xl">
            <NutritionHeader
              resolvedRange={selectedRange}
              onRangeChange={changeRange}
            />
            {dayScope === 'all' ? (
              <div className="mt-3 flex justify-end">
                <DayScopeSwitch scope={dayScope} onScopeChange={setDayScope} />
              </div>
            ) : null}
          </div>
        </div>
        <div className="flex min-h-0 flex-1 flex-col overflow-y-auto px-4 pb-6 sm:px-6 lg:px-8">
          <div className="m-auto w-full max-w-2xl">
            <InlineError
              isRetrying={overviewQuery.isRetrying}
              message={t('errors.overview')}
              onRetry={overviewQuery.retry}
              retryLabel={t('errors.retry')}
            />
          </div>
        </div>
      </main>
    );
  }

  // Tapping a column re-points the WHOLE page at that bucket — the calorie
  // hero, the gram legend and the nutrient grid — rather than opening a second
  // panel that repeats them. Tapping anywhere else puts the range back.
  // `activeIndex`, not `selectedIndex`: tapping a column with nothing logged
  // in it resolves to no detail, and the page stays on the range rather than
  // greying every other column around an empty one.
  const {
    macros,
    micronutrients,
    moreNutrients,
    dateSpan,
    selectedIndex: activeIndex,
  } = buildNutritionView(overview, selectedIndex, regional);
  const todayIndex = findTodayIndex(
    overview.daySeries.series[0]?.buckets ?? [],
    today
  );

  return (
    <MotionConfig reducedMotion="user">
      <main className="flex min-h-0 flex-1 flex-col">
        {/* Padding lives on the outer div so the inner max-w column aligns
            with the content cards' column below. */}
        <div className="shrink-0 px-4 pt-4 sm:px-6 lg:px-8">
          <div className="mx-auto mb-3 w-full max-w-2xl">
            <NutritionHeader
              resolvedRange={selectedRange}
              onRangeChange={changeRange}
              disabled={overviewQuery.isFetching}
            />
          </div>
        </div>

        {/* A click anywhere off the chart clears the selection; the chart stops
            propagation. It is a dismissal, not a control — everything inside
            stays reachable — and Escape does the same job from the keyboard. */}
        <div
          className="min-h-0 flex-1 overflow-y-auto px-4 pb-6 sm:px-6 lg:px-8"
          onClick={() => setSelectedIndex(null)}
          onKeyDown={(event) => {
            if (event.key === 'Escape') setSelectedIndex(null);
          }}
        >
          <div className="mx-auto flex min-h-full max-w-2xl flex-col">
            {/* `aria-busy` covers the column; `aria-live` does NOT. Announcing
                the whole subtree meant every range change read out the chart,
                the grid and the source line — the figure and its date span are
                what actually changed, and DaySummary marks those. */}
            <div
              aria-busy={overviewQuery.isFetching}
              className="flex flex-1 flex-col gap-7"
            >
              <DaySummary
                macros={macros}
                daySeries={overview.daySeries}
                resolvedRange={overview.resolvedRange}
                calorieAverages={overview.calorieAverages}
                previousCalorieAverages={overview.previousCalorieAverages}
                scope={dayScope}
                onScopeChange={setDayScope}
                dateSpan={dateSpan}
                isEmpty={overview.loggedDays === 0}
                todayIndex={todayIndex}
                selectedIndex={activeIndex}
                onSelect={(index) =>
                  setSelectedIndex((current) =>
                    current === index ? null : index
                  )
                }
              />
              {/* Nothing logged yet: the page keeps its shape at zero and the
                  prompt sits under the card rather than replacing everything,
                  so the layout someone will use every day is what they see
                  first. */}
              {overview.loggedDays === 0 ? <EmptyState /> : null}
              <NutrientSection
                micronutrients={micronutrients}
                moreNutrients={moreNutrients}
                locked={overview.micronutrientsLocked}
              />
              {/* The source line belongs to the page, not to the last section
                  above it — `mt-auto` keeps it on the bottom edge when the
                  content is short instead of floating mid-screen. */}
              <div className="mt-auto pt-7">
                <SourceAttribution />
              </div>
            </div>
          </div>
        </div>
      </main>
    </MotionConfig>
  );
}
