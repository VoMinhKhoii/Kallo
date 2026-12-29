'use client';

import { useQuery } from '@tanstack/react-query';
import { usePremiumGuard } from '@/components/billing/premium-guard-provider';
import { useKeptRead } from '@/hooks/recovery/use-kept-read';
import { useRegional } from '@/hooks/regional/use-regional';
import { keepReadablePrevious } from '@/lib/core/errors/kept-query-data';
import { nutritionOverviewQueryOptions } from '@/lib/domain/nutrition/nutrition-client';
import type {
  NutritionDayScope,
  NutritionRangeInput,
} from '@/lib/domain/nutrition/types';

export function useNutritionOverview(
  range: NutritionRangeInput,
  dayScope: NutritionDayScope,
  timezoneOffset: number | null
) {
  const { weekStart } = useRegional();
  const { locked } = usePremiumGuard();
  const query = useQuery({
    ...nutritionOverviewQueryOptions(
      range,
      dayScope,
      timezoneOffset,
      weekStart
    ),
    retry: false,
    placeholderData: keepReadablePrevious,
  });

  const read = useKeptRead(query, `${range}:${dayScope}`);
  const premiumLost =
    query.isError &&
    read.data?.micronutrientsLocked === false &&
    locked('micronutrients');
  const overview = premiumLost ? undefined : read.data;

  return {
    overview,
    isLoading: overview === undefined && !read.failed && !premiumLost,
    isFetching: query.isFetching,
    isRetrying: query.isFetching || read.retrying,
    isError: query.isError,
    error: query.error,
    refreshFailed: query.isError && overview !== undefined,
    retry: read.retry,
  };
}
