'use client';

import { useQueryClient } from '@tanstack/react-query';
import { createContext, type ReactNode, useCallback, useContext } from 'react';
import { mealDatesQueryOptions } from '@/hooks/meals/queries/meal-dates-query';
import { dailyMealsQueryOptions } from '@/hooks/meals/queries/use-daily-meals';
import { loggingDayQueryOptions } from '@/hooks/meals/queries/use-logging-day';
import { useRegional } from '@/hooks/regional/use-regional';
import { weightSummaryQueryOptions } from '@/hooks/weight/use-weight-summary';
import { heatmapQueryOptions } from '@/lib/domain/dashboard/heatmap-query';
import { PROGRESS_RANGE } from '@/lib/domain/dashboard/progress/progress';
import { getTodayDateString } from '@/lib/domain/dashboard/today';
import { nutritionOverviewQueryOptions } from '@/lib/domain/nutrition/nutrition-client';

function useRoutePrefetch(userId: string | undefined) {
  const queryClient = useQueryClient();
  const { weekStart } = useRegional();

  return useCallback(
    (href: string) => {
      if (!userId) return;
      const today = getTodayDateString();

      switch (href) {
        case '/dashboard':
          void queryClient.prefetchQuery(dailyMealsQueryOptions(today));
          void queryClient.prefetchQuery(
            weightSummaryQueryOptions(PROGRESS_RANGE)
          );
          void queryClient.prefetchQuery(heatmapQueryOptions(PROGRESS_RANGE));
          break;
        case '/logging':
          void queryClient.prefetchQuery(
            loggingDayQueryOptions(queryClient, userId, today)
          );
          void queryClient.prefetchQuery(
            mealDatesQueryOptions(userId, new Date().getTimezoneOffset())
          );
          break;
        case '/nutrition':
          void queryClient.prefetchQuery(
            nutritionOverviewQueryOptions(
              'auto',
              'complete',
              new Date().getTimezoneOffset(),
              weekStart
            )
          );
          break;
      }
    },
    [queryClient, userId, weekStart]
  );
}

const RoutePrefetchContext = createContext<(href: string) => void>(() => {});

export function RoutePrefetchProvider({
  userId,
  children,
}: {
  userId: string | undefined;
  children: ReactNode;
}) {
  const prefetch = useRoutePrefetch(userId);
  return (
    <RoutePrefetchContext.Provider value={prefetch}>
      {children}
    </RoutePrefetchContext.Provider>
  );
}

export function useNavIntent(href: string) {
  const prefetch = useContext(RoutePrefetchContext);
  const onIntent = () => prefetch(href);
  return {
    onPointerEnter: onIntent,
    onFocus: onIntent,
    onTouchStart: onIntent,
  };
}
