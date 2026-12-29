'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { dailyMealsKeys, loggingDayKeys } from '@/lib/domain/meals/query-keys';
import { shareMealWithFriends } from '@/lib/domain/social/circle-client';
import { circleFeedKeys } from '@/lib/domain/social/query-keys';

export function useShareMealWithFriends() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: shareMealWithFriends,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: loggingDayKeys.all });
      queryClient.invalidateQueries({ queryKey: dailyMealsKeys.all });
      queryClient.invalidateQueries({ queryKey: circleFeedKeys.all });
    },
  });
}
