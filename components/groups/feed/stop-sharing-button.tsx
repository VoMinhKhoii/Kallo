'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { EyeOff } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { ConfirmDialog } from '@/components/shared/confirm-dialog/confirm-dialog';
import { dailyMealsKeys, loggingDayKeys } from '@/lib/domain/meals/query-keys';
import { setMealShareVisibility } from '@/lib/domain/social/circle-client';
import {
  entryForShare,
  invalidateFeedQueries,
  isFeedQuery,
  removeFeedEntry,
} from '@/lib/domain/social/feed/feed-cache';

import { cacheMealShare } from '@/lib/domain/meals/save/cache-meal-share';

export function StopSharingButton({ mealId }: { mealId: string }) {
  const t = useTranslations('groups.shareControl');
  const cancel = useTranslations('groups.feed');
  const client = useQueryClient();
  const toastId = `stop-sharing-${mealId}`;
  const stop = useMutation({
    mutationFn: () => setMealShareVisibility(mealId, 'private'),
    onSuccess: async (result) => {
      const { shareId } = result;
      cacheMealShare(client, result);
      await client.cancelQueries({ predicate: (q) => isFeedQuery(q.queryKey) });
      client.setQueriesData(
        {
          predicate: (q) =>
            isFeedQuery(q.queryKey) && !!entryForShare(q.state.data, shareId),
        },
        (current) => removeFeedEntry(current, shareId)
      );
      invalidateFeedQueries(client);
      client.invalidateQueries({ queryKey: loggingDayKeys.all });
      client.invalidateQueries({ queryKey: dailyMealsKeys.all });
      toast.success(t('unsharedToast'), { id: toastId });
    },
    onError: (error) => {
      console.error('Failed to stop sharing a meal', error);
      toast.error(t('errorUnshare'), { id: toastId });
    },
  });
  return (
    <ConfirmDialog
      trigger={
        <button
          type="button"
          className="inline-flex min-h-11 items-center gap-1 transition-colors hover:text-kallo-text disabled:opacity-50"
          disabled={stop.isPending}
        >
          <EyeOff className="size-icon-inline" aria-hidden="true" />
          {t('stop')}
        </button>
      }
      title={t('stopTitle')}
      description={t('stopBody')}
      confirmLabel={t('stop')}
      cancelLabel={cancel('cancel')}
      pending={stop.isPending}
      onConfirm={(event) => {
        event.preventDefault();
        if (!stop.isPending) stop.mutate();
      }}
    />
  );
}
