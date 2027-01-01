'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { updateMealAction } from '@/lib/actions/meals/mutate-meal';
import type { LoggingDayData, PersistedMeal } from '@/lib/actions/meals/types';
import {
  dailyMealsKeys,
  invalidateMealDates,
  loggingDayKeys,
} from '@/lib/domain/meals/query-keys';
import {
  upsertById,
  upsertMealIntoList,
} from '@/lib/domain/meals/save/day-cache';

export function useUpdateMeal(userId: string, originDate: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (changes: Parameters<typeof updateMealAction>[0]) => {
      const saved = await updateMealAction(changes);
      const rows = new Map(
        saved.meal?.mealItemGroups.flatMap((group) =>
          group.ingredients.map((row) => [row.id, row.estimatedGrams] as const)
        )
      );
      if (
        saved.meal?.id !== changes.mealId ||
        changes.edits?.some(({ id, newGrams }) => rows.get(id) !== newGrams) ||
        changes.removeIds?.some((id) => rows.has(id))
      ) {
        throw new Error('Meal edit was not confirmed');
      }
      return saved;
    },
    onMutate: async () => {
      await queryClient.cancelQueries({
        queryKey: loggingDayKeys.byUserDate(userId, originDate),
      });
    },
    onSuccess: (data) => {
      const savedMeal = data.meal;
      const loggingDayKey = loggingDayKeys.byUserDate(userId, originDate);
      const dailyMealsKey = dailyMealsKeys.byDate(originDate);
      queryClient.setQueriesData<LoggingDayData>(
        { queryKey: loggingDayKey },
        (old) =>
          old
            ? {
                ...old,
                persistedMeals: upsertById(old.persistedMeals, savedMeal),
              }
            : old
      );
      queryClient.setQueriesData<PersistedMeal[]>(
        { queryKey: dailyMealsKey },
        (old) => upsertMealIntoList(old, savedMeal)
      );
    },
    onSettled: () => {
      queryClient.invalidateQueries({
        queryKey: loggingDayKeys.byUserDate(userId, originDate),
        refetchType: 'none',
      });
      queryClient.invalidateQueries({
        queryKey: dailyMealsKeys.byDate(originDate),
      });
      invalidateMealDates(queryClient);
    },
  });
}
