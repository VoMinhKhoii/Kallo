'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { dailyMealsKeys } from '@/lib/domain/meals/query-keys';
import { setMealShareVisibility } from '@/lib/domain/social/circle-client';
import { circleFeedKeys } from '@/lib/domain/social/query-keys';

interface ShareMealInput {
  mealId: string;
  visibility: 'private' | 'circle';
}

export function useShareMeal() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ mealId, visibility }: ShareMealInput) =>
      setMealShareVisibility(mealId, visibility),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: circleFeedKeys.all });
      queryClient.invalidateQueries({ queryKey: dailyMealsKeys.all });
    },
  });
}
