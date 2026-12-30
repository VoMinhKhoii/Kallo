'use client';

import { useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import {
  type Dispatch,
  type SetStateAction,
  useCallback,
  useState,
} from 'react';
import { toast } from 'sonner';
import { discardPendingAnalysisAction } from '@/lib/actions/meals/mutate-meal';
import type { LoggingDayData } from '@/lib/actions/meals/types';
import type { ChatMessage } from '@/lib/core/types/meal';
import { deferredUndo } from '@/lib/core/ui/undo-toast';
import {
  dailyMealsKeys,
  invalidateMealDates,
  loggingDayKeys,
} from '@/lib/domain/meals/query-keys';
import { mealShareInvitesKeys } from '@/lib/domain/social/query-keys';

export function useDiscardPending(args: {
  userId: string;
  selectedDate: string;
  setMessages: Dispatch<SetStateAction<ChatMessage[]>>;
}) {
  const { userId, selectedDate, setMessages } = args;
  const t = useTranslations('logging.feedArea');
  const queryClient = useQueryClient();
  const [hiddenAnalysisIds, setHiddenAnalysisIds] = useState<
    ReadonlySet<string>
  >(() => new Set());

  const setHidden = useCallback((analysisId: string, hidden: boolean) => {
    setHiddenAnalysisIds((prev) => {
      const next = new Set(prev);
      if (hidden) next.add(analysisId);
      else next.delete(analysisId);
      return next;
    });
  }, []);

  const handleDiscardPending = useCallback(
    (message: ChatMessage) => {
      const { analysisId } = message;
      if (!analysisId) return;
      setHidden(analysisId, true);

      const dropEverywhere = async () => {
        await queryClient.cancelQueries({
          queryKey: loggingDayKeys.byUserDate(userId, selectedDate),
        });
        setMessages((prev) => prev.filter((m) => m.analysisId !== analysisId));
        queryClient.setQueriesData<LoggingDayData>(
          { queryKey: loggingDayKeys.byUserDate(userId, selectedDate) },
          (old) =>
            old
              ? {
                  ...old,
                  pendingConfirmations: old.pendingConfirmations.filter(
                    (pending) => pending.id !== analysisId
                  ),
                }
              : old
        );
        setHidden(analysisId, false);
      };
      const commit = async () => {
        let result: Awaited<ReturnType<typeof discardPendingAnalysisAction>>;
        try {
          result = await discardPendingAnalysisAction({ analysisId });
        } catch {
          setHidden(analysisId, false);
          toast.error(t('discardError'));
          return;
        }
        await dropEverywhere();
        const goneElsewhere = !result.success;
        queryClient.invalidateQueries({
          queryKey: loggingDayKeys.byUserDate(userId, selectedDate),
          refetchType: goneElsewhere ? 'active' : 'none',
        });
        if (goneElsewhere) {
          queryClient.invalidateQueries({
            queryKey: dailyMealsKeys.byDate(selectedDate),
          });
          invalidateMealDates(queryClient);
        }
        queryClient.invalidateQueries({ queryKey: mealShareInvitesKeys.all });
      };

      toast(
        t('pendingDiscarded'),
        deferredUndo(t('undo'), commit, () => setHidden(analysisId, false))
      );
    },
    [userId, selectedDate, queryClient, setMessages, setHidden, t]
  );

  return { hiddenAnalysisIds, handleDiscardPending };
}
