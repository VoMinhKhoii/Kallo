'use client';

import { useLocale, useTranslations } from 'next-intl';
import {
  compositionFromGrams,
  roundedMacroGrams,
} from '@/components/shared/nutrition/composition';
import { CompositionBar } from '@/components/shared/nutrition/composition-bar';
import { MacroScale } from '@/components/shared/nutrition/macro-scale';
import { SurfaceState } from '@/components/shared/surface-state/surface-state';
import { useRegional } from '@/hooks/regional/use-regional';
import { DASHBOARD_CAST } from '@/lib/brand/illustrations/casts/dashboard';
import { formatTime } from '@/lib/core/regional/regional';
import { capitalizeFirst } from '@/lib/core/text/capitalize';
import type { MealEntry } from '@/lib/core/types/dashboard';

interface MealListProps {
  meals: MealEntry[];
}

/** Today's logged meals, newest first, or the empty surface when none. */
export function MealList({ meals }: MealListProps) {
  const t = useTranslations('dashboard');

  if (meals.length === 0) {
    return (
      <SurfaceState
        cast={DASHBOARD_CAST}
        className="h-full min-h-[96px]"
        compact
        kind="empty"
        subtitle={t('mealReceiptsHint')}
        title={t('noMealsToday')}
      />
    );
  }

  return (
    <div className="flex h-full min-h-0 flex-col">
      {/* Phones take the Flutter Today screen's section title (17px semibold,
          sentence case) and set the rows on their own white card; from md the
          whole dock is one card and this is its quiet eyebrow. */}
      <div className="mb-2 flex items-baseline justify-between">
        <span className="font-semibold text-[17px] text-kallo-text md:font-medium md:text-label md:text-kallo-text-muted md:uppercase md:tracking-[0.3px]">
          {t('recentMeals')}
        </span>
        <span className="text-kallo-text-muted text-xs tabular-nums">
          {t('mealsLogged', { count: meals.length })}
        </span>
      </div>

      {/* Rows follow the Circle feed's vocabulary, because a meal should read
          the same whether you are looking at your own dock or at a friend's
          post: the name with its time, the calorie figure with its unit left
          quiet, the composition bar, then the macro figures under it. Dropped
          from the feed's version: the avatar, the author, the action row and
          the replies — social affordances with nothing to say on your own
          dashboard. The meal name takes the bold-ink identity slot the
          author's name held there. */}
      <div
        className="flex min-h-0 flex-1 flex-col divide-y divide-kallo-border/50 overflow-y-auto rounded-2xl bg-card px-4 [-ms-overflow-style:none] [scrollbar-width:none] md:rounded-none md:bg-transparent md:px-0 [&::-webkit-scrollbar]:hidden"
        data-testid="meal-list-scroll"
      >
        {meals.map((meal) => (
          <MealRow key={meal.id} meal={meal} />
        ))}
      </div>
    </div>
  );
}

/** One meal: capitalised label, time, composition bar and macro figures. */
function MealRow({ meal }: { meal: MealEntry }) {
  const locale = useLocale();
  const regional = useRegional();
  // Spelled once: the bar and the figures under it read the same record.
  const grams = {
    protein: meal.proteinG,
    carbohydrate: meal.carbsG,
    fat: meal.fatG,
  };
  const composition = compositionFromGrams(grams);

  return (
    <div className="flex flex-col gap-1 py-3">
      <div className="flex items-baseline justify-between gap-3">
        {/* Capitalised at the render site, as the Flutter MealBlock does: the
            label is the user's raw composer input, and it has to stay raw for
            editing and re-logging. */}
        <span className="line-clamp-2 min-w-0 font-medium text-body text-kallo-text leading-[1.45]">
          {capitalizeFirst(meal.label)}
        </span>
        <time
          className="shrink-0 text-kallo-text-muted text-xs desk:text-sm tabular-nums"
          dateTime={meal.loggedAt}
        >
          {formatTime(regional, meal.loggedAt)}
        </time>
      </div>

      {/* The figure carries the mass, not the word. */}
      <span className="text-kallo-text-muted text-xs desk:text-sm">
        <span className="font-medium font-sans-display text-body text-kallo-text tabular-nums">
          {meal.calories.toLocaleString(locale)}
        </span>{' '}
        kcal
      </span>

      {composition.totalKcal > 0 && (
        <>
          <CompositionBar
            className="mt-1"
            segments={composition.segments}
            variant="compact"
          />
          <MacroScale className="mt-1" grams={roundedMacroGrams(grams)} />
        </>
      )}
    </div>
  );
}
