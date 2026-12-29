'use client';

import { queryOptions, useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { useQueryRetry } from '@/hooks/recovery/use-query-retry';
import type { MealDateSummary } from '@/lib/domain/logging/types';
import { fetchMealDateSummaries } from '@/lib/domain/meals/meals-client';

export function mealDatesQueryOptions(userId: string, timezoneOffset: number) {
  return queryOptions<MealDateSummary[]>({
    queryKey: ['meal-dates', userId, timezoneOffset],
    queryFn: () => fetchMealDateSummaries({ timezoneOffset }),
    staleTime: 60_000,
  });
}

export function useMealDates(
  userId: string,
  timezoneOffset: number,
  isDayError: boolean
) {
  const query = useQuery(mealDatesQueryOptions(userId, timezoneOffset));
  const { failed, retrying, retry } = useQueryRetry(query);
  const isError = failed || (query.isPending && query.isPaused);
  const recoversWithDay = isDayError && isError;
  const [isRetryingWithDay, setIsRetryingWithDay] = useState(false);

  const retryWithDay = async () => {
    if (retrying) return;
    setIsRetryingWithDay(true);
    await query.refetch({ cancelRefetch: false });
    setIsRetryingWithDay(false);
  };

  return {
    summaries: query.data ?? [],
    isPending: query.isPending && !isError,
    isError,
    isRetrying: retrying,
    onRetry: recoversWithDay || isRetryingWithDay ? undefined : retry,
    retryWithDay: recoversWithDay ? retryWithDay : undefined,
  };
}
