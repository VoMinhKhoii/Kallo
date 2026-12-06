'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { MealShareInvite } from '@/lib/actions/meal-sharing/types';
import { loggingDayKeys } from '@/lib/domain/meals/query-keys';
import {
  acceptMealShareInvite,
  dismissMealShareInvite,
  fetchMealShareInvites,
  stageCheatMealShareInvite,
} from '@/lib/domain/social/circle-client';
import {
  circleFeedKeys,
  mealShareInvitesKeys,
} from '@/lib/domain/social/query-keys';

function localDateString(): string {
  const now = new Date();
  const yyyy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

export function useMealShareInvites() {
  return useQuery<MealShareInvite[]>({
    queryKey: mealShareInvitesKeys.all,
    queryFn: fetchMealShareInvites,
    staleTime: 30_000,
  });
}

export function useMealShareInviteCount(): number {
  const { data } = useMealShareInvites();
  return data?.length ?? 0;
}

export function useAcceptMealShareInvite() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (inviteId: string) =>
      acceptMealShareInvite({
        inviteId,
        loggedDate: localDateString(),
        timezoneOffset: new Date().getTimezoneOffset(),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: mealShareInvitesKeys.all });
      queryClient.invalidateQueries({ queryKey: loggingDayKeys.all });
      queryClient.invalidateQueries({ queryKey: circleFeedKeys.all });
      queryClient.invalidateQueries({ queryKey: ['meal-dates'] });
    },
  });
}

export function useStageCheatMealShareInvite() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (inviteId: string) => stageCheatMealShareInvite(inviteId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: mealShareInvitesKeys.all });
      queryClient.invalidateQueries({ queryKey: loggingDayKeys.all });
      queryClient.invalidateQueries({ queryKey: ['meal-dates'] });
    },
  });
}

export function useDismissMealShareInvite() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (inviteId: string) => dismissMealShareInvite(inviteId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: mealShareInvitesKeys.all });
    },
  });
}
