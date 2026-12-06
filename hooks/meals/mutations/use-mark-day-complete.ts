'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { markDayCompleteAction } from '@/lib/actions/meals/day/mark-day-complete';
import { dailyMealsKeys, loggingDayKeys } from '@/lib/domain/meals/query-keys';
import { nutritionKeys } from '@/lib/domain/nutrition/query-keys';

export function useMarkDayComplete(userId: string, date: string) {
  const t = useTranslations('logging.feedArea.partialDayNotice');
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: () =>
      markDayCompleteAction({
        date,
        timezoneOffset: new Date().getTimezoneOffset(),
      }),
    onError: () => {
      toast.error(t('markError'));
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: loggingDayKeys.byUserDate(userId, date),
      });
      queryClient.invalidateQueries({ queryKey: dailyMealsKeys.byDate(date) });
      queryClient.invalidateQueries({
        queryKey: nutritionKeys.all,
        refetchType: 'none',
      });
      queryClient.invalidateQueries({
        queryKey: ['dashboard'],
        refetchType: 'none',
      });
    },
  });
}
