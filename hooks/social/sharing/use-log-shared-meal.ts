'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { useRegional } from '@/hooks/regional/use-regional';
import { useSharingChoice } from '@/hooks/social/sharing/use-sharing-choice';
import { toLocalDayKey } from '@/lib/core/date/day-key';
import { formatShortDay } from '@/lib/core/regional/regional';
import {
  dailyMealsKeys,
  invalidateMealDates,
  loggingDayKeys,
} from '@/lib/domain/meals/query-keys';
import { logSharedMeal } from '@/lib/domain/social/circle-client';

export function useLogSharedMeal() {
  const t = useTranslations('groups.feed');
  const regional = useRegional();
  const queryClient = useQueryClient();
  const sharingChoice = useSharingChoice();
  return useMutation({
    mutationFn: async (input: { shareId: string; factor: 1 | 0.5 }) => {
      await sharingChoice.ensure();
      const now = new Date();
      const timezoneOffset = now.getTimezoneOffset();
      return logSharedMeal({
        ...input,
        loggedDate: toLocalDayKey(now, timezoneOffset),
        timezoneOffset,
      });
    },
    onSuccess: async ({ meal }) => {
      await Promise.all([
        queryClient.cancelQueries({ queryKey: loggingDayKeys.all }),
        queryClient.cancelQueries({ queryKey: dailyMealsKeys.all }),
      ]);
      queryClient.invalidateQueries({ queryKey: loggingDayKeys.all });
      queryClient.invalidateQueries({ queryKey: dailyMealsKeys.all });
      invalidateMealDates(queryClient);
      const logged = new Date(meal.loggedAt);
      const today = new Date();
      if (logged.toDateString() === today.toDateString()) {
        toast.success(t('logSuccess'));
      } else {
        const date = formatShortDay(regional, logged);
        toast.success(t('logSuccessOn', { date }));
      }
    },
    onError: () => toast.error(t('logError')),
  });
}
