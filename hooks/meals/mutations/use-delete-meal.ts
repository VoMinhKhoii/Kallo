'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { deleteMealAction } from '@/lib/actions/meals/mutate-meal';
import type { LoggingDayData, PersistedMeal } from '@/lib/actions/meals/types';
import {
  dailyMealsKeys,
  invalidateMealDates,
  loggingDayKeys,
} from '@/lib/domain/meals/query-keys';

export function useDeleteMeal(userId: string, originDate: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: deleteMealAction,
    onMutate: async ({ mealId }) => {
      const loggingDayFilter = {
        queryKey: loggingDayKeys.byUserDate(userId, originDate),
      };
      const dailyMealsKey = dailyMealsKeys.byDate(originDate);
      await Promise.all([
        queryClient.cancelQueries(loggingDayFilter),
        queryClient.cancelQueries({ queryKey: dailyMealsKey }),
      ]);
      const loggingDaySnapshots =
        queryClient.getQueriesData<LoggingDayData>(loggingDayFilter);
      const dailyMeals =
        queryClient.getQueryData<PersistedMeal[]>(dailyMealsKey);

      queryClient.setQueriesData<LoggingDayData>(loggingDayFilter, (old) =>
        old
          ? {
              ...old,
              persistedMeals: old.persistedMeals.filter(
                (meal) => meal.id !== mealId
              ),
            }
          : old
      );
      if (dailyMeals) {
        queryClient.setQueryData<PersistedMeal[]>(
          dailyMealsKey,
          dailyMeals.filter((meal) => meal.id !== mealId)
        );
      }

      return { loggingDaySnapshots, dailyMeals, dailyMealsKey };
    },
    onError: (error, _vars, context) => {
      if (context?.loggingDaySnapshots) {
        for (const [key, data] of context.loggingDaySnapshots) {
          queryClient.setQueryData(key, data);
        }
      }
      if (context?.dailyMeals) {
        queryClient.setQueryData(context.dailyMealsKey, context.dailyMeals);
      }
      toast.error(
        error instanceof Error ? error.message : 'Không thể xóa bữa ăn.'
      );
    },
    onSettled: (_data, error) => {
      queryClient.invalidateQueries({
        queryKey: loggingDayKeys.byUserDate(userId, originDate),
        refetchType: error ? 'active' : 'none',
      });
      queryClient.invalidateQueries({
        queryKey: dailyMealsKeys.byDate(originDate),
      });
      invalidateMealDates(queryClient);
    },
  });
}
