'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useSharingChoice } from '@/hooks/social/sharing/use-sharing-choice';
import { saveManualMealAction } from '@/lib/actions/logging/manual-meals';
import { itemLabel } from '@/lib/domain/logging/manual-logging';
import {
  findSavedMeal,
  SaveNotSentError,
} from '@/lib/domain/meals/save/manual-save-attempt';
import {
  buildOptimisticManualMeal,
  type SaveManualMealVariables,
} from '@/lib/domain/meals/save/optimistic-manual-meal';
import {
  applyOptimisticMeal,
  reconcileSavedMeal,
  restoreMealSnapshots,
  settleMealSave,
} from '@/lib/domain/meals/save/save-choreography';

export function useSaveManualMeal(userId: string) {
  const queryClient = useQueryClient();
  const sharingChoice = useSharingChoice();

  const mutation = useMutation({
    mutationFn: async (variables: SaveManualMealVariables) => {
      try {
        return await saveManualMealAction({
          mealId: variables.mealId,
          name: variables.name,
          items: variables.items.map((item) => ({
            foodCompositionId: item.ingredient.id,
            grams: item.grams,
            label: itemLabel(item),
          })),
          mealSlot: variables.mealSlot,
          loggedDate: variables.loggedDate,
          timezoneOffset: variables.timezoneOffset,
        });
      } catch (error) {
        const meal = await findSavedMeal(variables);
        if (meal) return { mealId: meal.id, meal };
        throw error;
      }
    },
    onMutate: async (variables) => {
      await sharingChoice.ensure().catch((error: unknown) => {
        throw new SaveNotSentError(error);
      });
      return applyOptimisticMeal(
        queryClient,
        userId,
        variables.originDate,
        buildOptimisticManualMeal(variables)
      );
    },
    onSuccess: (data, variables, context) =>
      reconcileSavedMeal(
        queryClient,
        userId,
        variables.originDate,
        data.meal,
        undefined,
        context?.snapshots,
        context?.dayFetchCancelled
      ),
    onError: (_error, _vars, context) =>
      restoreMealSnapshots(queryClient, context),
    onSettled: (_data, error, variables) =>
      settleMealSave(queryClient, userId, variables.originDate, error),
  });
  return { ...mutation, userId };
}
