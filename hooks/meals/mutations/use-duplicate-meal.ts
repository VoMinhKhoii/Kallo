'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { duplicateMealAction } from '@/lib/actions/meals/duplicate-meal';
import type { PersistedMeal } from '@/lib/actions/meals/types';
import {
  applyOptimisticMeal,
  reconcileSavedMeal,
  rollbackOptimisticMeal,
  settleMealSave,
} from '@/lib/domain/meals/save/save-choreography';

interface DuplicateMealVariables {
  source: PersistedMeal;
  newMealId: string;
  originDate: string;
  loggedDate: string;
  timezoneOffset: number;
  loggedAt: string;
}

export function useDuplicateMeal(userId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (v: DuplicateMealVariables) =>
      duplicateMealAction({
        mealId: v.source.id,
        newMealId: v.newMealId,
        loggedDate: v.loggedDate,
        timezoneOffset: v.timezoneOffset,
      }),
    onMutate: (v) =>
      applyOptimisticMeal(queryClient, userId, v.originDate, {
        ...v.source,
        id: v.newMealId,
        loggedAt: v.loggedAt,
        share: null,
      }),
    onSuccess: (data, v, context) =>
      reconcileSavedMeal(
        queryClient,
        userId,
        v.originDate,
        data.meal,
        undefined,
        context?.snapshots,
        context?.dayFetchCancelled
      ),
    onError: (error, _v, context) =>
      rollbackOptimisticMeal(queryClient, error, context),
    onSettled: (_data, error, v) =>
      settleMealSave(queryClient, userId, v.originDate, error),
  });
}
