'use client';

import {
  type QueryClient,
  queryOptions,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import type { LoggingDayData } from '@/lib/actions/meals/types';
import { fetchLoggingDay } from '@/lib/domain/meals/meals-client';
import { loggingDayKeys } from '@/lib/domain/meals/query-keys';
import { mealShareInvitesKeys } from '@/lib/domain/social/query-keys';

function isToday(dateStr: string): boolean {
  const today = new Date();
  const yyyy = today.getFullYear();
  const mm = String(today.getMonth() + 1).padStart(2, '0');
  const dd = String(today.getDate()).padStart(2, '0');
  return dateStr === `${yyyy}-${mm}-${dd}`;
}

export function useLoggingDay(userId: string, date: string) {
  const queryClient = useQueryClient();
  return useQuery(loggingDayQueryOptions(queryClient, userId, date));
}

export function loggingDayQueryOptions(
  queryClient: QueryClient,
  userId: string,
  date: string
) {
  const timezoneOffset = new Date().getTimezoneOffset();

  return queryOptions<LoggingDayData>({
    queryKey: loggingDayKeys.byUserDateOffset(userId, date, timezoneOffset),
    queryFn: async () => {
      const day = await fetchLoggingDay({ date, timezoneOffset });
      if (day.releasedInvites) {
        queryClient.invalidateQueries({ queryKey: mealShareInvitesKeys.all });
      }
      return day;
    },
    staleTime: isToday(date) ? 30_000 : 5 * 60_000,
    structuralSharing: true,
  });
}
