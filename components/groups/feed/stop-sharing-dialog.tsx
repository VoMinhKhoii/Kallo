'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import type { RefObject } from 'react';
import { toast } from 'sonner';
import { ConfirmDialog } from '@/components/shared/confirm-dialog/confirm-dialog';
import { dailyMealsKeys, loggingDayKeys } from '@/lib/domain/meals/query-keys';
import { cacheMealShare } from '@/lib/domain/meals/save/cache-meal-share';
import { setMealShareVisibility } from '@/lib/domain/social/circle-client';
import {
  feedsWith,
  invalidateFeedQueries,
  isFeedQuery,
  removeFeedEntry,
} from '@/lib/domain/social/feed/feed-cache';

export function StopSharingDialog({
  mealId,
  open,
  onOpenChange,
  returnFocusRef,
}: {
  mealId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  returnFocusRef: RefObject<HTMLElement | null>;
}) {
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
      client.setQueriesData(feedsWith(shareId), (current) =>
        removeFeedEntry(current, shareId)
      );
      invalidateFeedQueries(client);
      client.invalidateQueries({ queryKey: loggingDayKeys.all });
      client.invalidateQueries({ queryKey: dailyMealsKeys.all });
      onOpenChange(false);
      toast.success(t('unsharedToast'), { id: toastId });
    },
    onError: (error) => {
      console.error('Failed to stop sharing a meal', error);
      toast.error(t('errorUnshare'), { id: toastId });
    },
  });
  return (
    <ConfirmDialog
      open={open}
      onOpenChange={onOpenChange}
      returnFocusRef={returnFocusRef}
      title={t('stopTitle')}
      description={t('stopBody')}
      confirmLabel={t('stop')}
      cancelLabel={cancel('cancel')}
      pending={stop.isPending}
      onConfirm={(event) => {
        event.preventDefault();
        stop.mutate();
      }}
    />
  );
}
