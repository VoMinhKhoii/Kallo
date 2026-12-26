'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { skipDayAction } from '@/lib/actions/meals/day/skip-day';

export function useSkipDay(date: string) {
  const t = useTranslations('dashboard.adherenceHeatmap.dayDialog');
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: () =>
      skipDayAction({ date, timezoneOffset: new Date().getTimezoneOffset() }),
    onError: (error) => {
      console.error('Skipping a day failed', error);
      toast.error(t('skipError'));
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['dashboard', 'heatmapData'] });
    },
  });
}
