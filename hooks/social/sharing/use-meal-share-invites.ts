'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useSharingChoice } from '@/hooks/social/sharing/use-sharing-choice';
import type { MealShareInvite } from '@/lib/actions/meal-sharing/types';
import { loggingDayKeys } from '@/lib/domain/meals/query-keys';
import { trackInviteOutcome } from '@/lib/domain/notifications/invite-outcomes/invite-outcomes';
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
  const sharingChoice = useSharingChoice();
  return useMutation({
    mutationFn: async (inviteId: string) => {
      await sharingChoice.ensure();
      return acceptMealShareInvite({
        inviteId,
        loggedDate: localDateString(),
        timezoneOffset: new Date().getTimezoneOffset(),
      });
    },
    ...trackInviteOutcome(queryClient, 'accepted'),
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
    ...trackInviteOutcome(queryClient, 'accepted'),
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
    ...trackInviteOutcome(queryClient, 'dismissed'),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: mealShareInvitesKeys.all });
    },
  });
}

export function useRetireMealShareInvite() {
  const queryClient = useQueryClient();
  return (inviteId: string) => {
    queryClient.setQueryData<MealShareInvite[]>(
      mealShareInvitesKeys.all,
      (current) => current?.filter((invite) => invite.id !== inviteId)
    );
    queryClient.invalidateQueries({ queryKey: mealShareInvitesKeys.all });
  };
}
