'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useSharingChoice } from '@/hooks/social/sharing/use-sharing-choice';
import { confirmAndSaveMealAction } from '@/lib/actions/meals/confirm-and-save';
import { relogCandidatesKeys } from '@/lib/domain/meals/query-keys';
import {
  buildOptimisticMeal,
  type ConfirmMealVariables,
} from '@/lib/domain/meals/save/optimistic-meal';
import {
  applyOptimisticMeal,
  reconcileSavedMeal,
  rollbackOptimisticMeal,
  settleMealSave,
} from '@/lib/domain/meals/save/save-choreography';
import { track } from '@/lib/infra/telemetry/analytics/track';

export function useConfirmMeal(
  userId: string,
  removeDraft?: (analysisId: string) => void
) {
  const queryClient = useQueryClient();
  const sharingChoice = useSharingChoice();

  return useMutation({
    mutationFn: ({
      originDate: _originDate,
      parsedMeal: _parsedMeal,
      rawInput: _rawInput,
      loggedAt: _loggedAt,
      cheat: _cheat,
      ...input
    }: ConfirmMealVariables) => confirmAndSaveMealAction(input),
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
      rollbackOptimisticMeal(queryClient, error, context),
    onSettled: (_data, error, variables) =>
      settleMealSave(queryClient, userId, variables.originDate, error, [
        ['recent-cheat-occasions'],
        relogCandidatesKeys.all,
      ]),
  });
}
