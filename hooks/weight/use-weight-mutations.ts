'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { weightSummaryKeys } from '@/hooks/weight/use-weight-summary';
import {
  deleteWeightLogAction,
  logWeightAction,
} from '@/lib/actions/tracking/weight';
import type { WeightSummaryData } from '@/lib/core/types/weight';
import type { WeightLogInput } from '@/lib/core/validation/weight';
import { nutritionKeys } from '@/lib/domain/nutrition/query-keys';

type WeightSummarySnapshot = Array<
  [readonly unknown[], WeightSummaryData | undefined]
>;

function applyOptimisticWeight(
  prev: WeightSummaryData | undefined,
  { weightKg, loggedDate }: WeightLogInput
): WeightSummaryData | undefined {
  if (!prev) return prev;
  const weights = [...prev.weights];
  const weightDates = [...prev.weightDates];
  const index = weightDates.indexOf(loggedDate);
  if (index === -1) {
    weightDates.push(loggedDate);
    weights.push(weightKg);
  } else {
    weights[index] = weightKg;
  }
  return {
    ...prev,
    weights,
    weightDates,
    daysLogged: weights.length,
    currentWeight: weightKg,
    currentWeightDate: loggedDate,
    todayWeight: weightKg,
  };
}

export function useLogWeight() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: logWeightAction,
    onMutate: async (variables: WeightLogInput) => {
      await queryClient.cancelQueries({ queryKey: weightSummaryKeys.all });
      const snapshot = queryClient.getQueriesData<WeightSummaryData>({
        queryKey: weightSummaryKeys.all,
      }) as WeightSummarySnapshot;
      queryClient.setQueriesData<WeightSummaryData>(
        { queryKey: weightSummaryKeys.all },
        (prev) => applyOptimisticWeight(prev, variables)
      );
      return { snapshot };
    },
    onError: (error, _variables, context) => {
      if (context?.snapshot) {
        for (const [key, data] of context.snapshot) {
          queryClient.setQueryData(key, data);
        }
      }
      toast.error(
        error instanceof Error ? error.message : 'Không thể lưu cân nặng.'
      );
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: weightSummaryKeys.all });
      void queryClient.invalidateQueries({ queryKey: nutritionKeys.all });
    },
  });
}

export function useDeleteWeightLog() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: deleteWeightLogAction,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: weightSummaryKeys.all });
      await queryClient.invalidateQueries({ queryKey: nutritionKeys.all });
    },
    onError: (error) => {
      toast.error(
        error instanceof Error ? error.message : 'Không thể xoá cân nặng.'
      );
    },
  });
}
