'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { useSharingChoice } from '@/hooks/social/sharing/use-sharing-choice';
import { confirmPendingMealAction } from '@/lib/actions/meals/confirm-and-save';
import { relogCandidatesKeys } from '@/lib/domain/meals/query-keys';
import {
  buildOptimisticMeal,
  type ConfirmMealVariables,
  PendingMealUnavailable,
} from '@/lib/domain/meals/save/optimistic-meal';
import {
  applyOptimisticMeal,
  reconcileSavedMeal,
  restoreMealSnapshots,
  rollbackOptimisticMeal,
  settleMealSave,
} from '@/lib/domain/meals/save/save-choreography';
import { track } from '@/lib/infra/telemetry/analytics/track';

export function useConfirmMeal(
  userId: string,
  {
    removeDraft,
    inlineErrors,
  }: {
    removeDraft?: (analysisId: string) => void;
    inlineErrors?: boolean;
  } = {}
) {
  const queryClient = useQueryClient();
  const t = useTranslations('logging.feedArea');
  const sharingChoice = useSharingChoice();

  return useMutation({
    mutationFn: async ({
      originDate: _originDate,
      parsedMeal: _parsedMeal,
      rawInput: _rawInput,
      loggedAt: _loggedAt,
      cheat: _cheat,
      ...input
    }: ConfirmMealVariables) => {
      const result = await confirmPendingMealAction(input);
      if (result.meal === null)
        throw new PendingMealUnavailable(t('estimateUnavailable'));
      return result;
    },
    onMutate: async (variables) => {
      await sharingChoice.ensure();
      removeDraft?.(variables.analysisId);
      return applyOptimisticMeal(
        queryClient,
        userId,
        variables.originDate,
        buildOptimisticMeal(
          variables.parsedMeal,
          variables.rawInput,
          variables.loggedAt,
          variables.mealId,
          variables.edits,
          variables.cheat
        ),
        variables.analysisId
      );
    },
    onSuccess: (data, variables, context) => {
      track('meal_logged', {
        method: 'ai',
        is_cheat: Boolean(variables.cheat),
      });
      return reconcileSavedMeal(
        queryClient,
        userId,
        variables.originDate,
        data.meal,
        variables.analysisId,
        context?.snapshots,
        context?.dayFetchCancelled
      );
    },
    onError: (error, _vars, context) =>
      inlineErrors
        ? restoreMealSnapshots(queryClient, context)
        : rollbackOptimisticMeal(queryClient, error, context),
    onSettled: (_data, error, variables) =>
      settleMealSave(queryClient, userId, variables.originDate, error, [
        ['recent-cheat-occasions'],
        relogCandidatesKeys.all,
      ]),
  });
}
