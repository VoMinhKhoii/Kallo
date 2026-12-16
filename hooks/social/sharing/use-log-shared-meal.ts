'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { useSharingChoice } from '@/hooks/social/sharing/use-sharing-choice';
import { dailyMealsKeys, loggingDayKeys } from '@/lib/domain/meals/query-keys';
import { logSharedMeal } from '@/lib/domain/social/circle-client';

function localDateString(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function useLogSharedMeal() {
  const t = useTranslations('groups.feed');
  const queryClient = useQueryClient();
  const sharingChoice = useSharingChoice();
  return useMutation({
    mutationFn: async (input: { shareId: string; factor: 1 | 0.5 }) => {
      await sharingChoice.ensure();
      return logSharedMeal({
        ...input,
        loggedDate: localDateString(),
        timezoneOffset: new Date().getTimezoneOffset(),
      });
    },
    onSuccess: async () => {
      await Promise.all([
        queryClient.cancelQueries({ queryKey: loggingDayKeys.all }),
        queryClient.cancelQueries({ queryKey: dailyMealsKeys.all }),
      ]);
      queryClient.invalidateQueries({ queryKey: loggingDayKeys.all });
      queryClient.invalidateQueries({ queryKey: dailyMealsKeys.all });
      queryClient.invalidateQueries({ queryKey: ['meal-dates'] });
      toast.success(t('logSuccess'));
    },
    onError: () => toast.error(t('logError')),
  });
}
