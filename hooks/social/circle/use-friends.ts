'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { CircleMember } from '@/lib/actions/groups/types';
import { notificationKeys } from '@/lib/domain/notifications/query-keys';
import {
  blockFriend,
  fetchFriends,
  removeFriend,
  reportFriend,
} from '@/lib/domain/social/circle-client';
import {
  chatGroupsKeys,
  circleFeedKeys,
  friendsFeedReadMarkerKeys,
  friendsKeys,
  friendsThreadFeedKeys,
  shareThreadKeys,
} from '@/lib/domain/social/query-keys';

export function useFriends(options?: { enabled?: boolean }) {
  return useQuery<CircleMember[]>({
    queryKey: friendsKeys.all,
    queryFn: fetchFriends,
    enabled: options?.enabled ?? true,
  });
}

export function useReportFriend() {
  return useMutation({ mutationFn: reportFriend });
}

export function useRemoveFriend() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (targetUserId: string) => removeFriend(targetUserId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: friendsKeys.all });
      queryClient.invalidateQueries({ queryKey: circleFeedKeys.all });
      queryClient.invalidateQueries({
        queryKey: friendsFeedReadMarkerKeys.all,
      });
    },
  });
}

const BLOCK_AFFECTED_KEYS = [
  friendsKeys.all,
  circleFeedKeys.all,
  friendsFeedReadMarkerKeys.all,
  friendsThreadFeedKeys.all,
  shareThreadKeys.all,
  chatGroupsKeys.all,
  notificationKeys.all,
] as const;

export function useBlockFriend() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (targetUserId: string) => blockFriend(targetUserId),
    onSuccess: () => {
      for (const queryKey of BLOCK_AFFECTED_KEYS) {
        queryClient.invalidateQueries({ queryKey });
      }
    },
  });
}
