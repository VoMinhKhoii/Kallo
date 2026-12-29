'use client';

import { queryOptions, useQuery } from '@tanstack/react-query';
import type { PersistedMeal } from '@/lib/actions/meals/types';
import { fetchMealsByDate } from '@/lib/domain/meals/meals-client';
import { dailyMealsKeys } from '@/lib/domain/meals/query-keys';

function isToday(dateStr: string): boolean {
  const today = new Date();
  const yyyy = today.getFullYear();
  const mm = String(today.getMonth() + 1).padStart(2, '0');
  const dd = String(today.getDate()).padStart(2, '0');
  return dateStr === `${yyyy}-${mm}-${dd}`;
}

export function useDailyMeals(date: string) {
  return useQuery(dailyMealsQueryOptions(date));
}

export function dailyMealsQueryOptions(date: string) {
  const timezoneOffset = new Date().getTimezoneOffset();

  return queryOptions<PersistedMeal[]>({
    queryKey: dailyMealsKeys.byDate(date),
    queryFn: () => fetchMealsByDate({ date, timezoneOffset }),
    staleTime: isToday(date) ? 30_000 : 5 * 60_000,
    structuralSharing: true,
  });
}
