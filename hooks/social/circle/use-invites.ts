import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { postJson, request } from '@/lib/api/client-fetch';
import type {
  GroupLink,
  Invitation,
  InviteLink,
  ManageGroupLink,
} from '@/lib/api/contracts/social/invites';
import {
  chatGroupsKeys,
  circleFeedKeys,
  friendsKeys,
} from '@/lib/domain/social/query-keys';

export function useFriendLink() {
  return useQuery({
    queryKey: ['friend-link'],
    queryFn: ({ signal }) => request<InviteLink>('/api/v1/invites', { signal }),
    gcTime: 0,
    staleTime: 0,
  });
}

export function useGroupLink(groupId: string) {
  const client = useQueryClient();
  const path = `/api/v1/chat-groups/${groupId}/link`;
  const queryKey = [...chatGroupsKeys.detail(groupId), 'link'];
  const state = useQuery({
    queryKey,
    queryFn: ({ signal }) => request<GroupLink>(path, { signal }),
    retry: false,
    gcTime: 0,
    staleTime: 0,
  });
  const change = useMutation({
    mutationFn: (input: ManageGroupLink) => postJson<GroupLink>(path, input),
    onMutate: () => client.cancelQueries({ queryKey }),
    onSuccess: async (data) => {
      await client.cancelQueries({ queryKey });
      client.setQueryData(queryKey, data);
    },
    onError: () => client.invalidateQueries({ queryKey }),
  });
  return { state, change };
}

export function useAcceptInvitation(ref: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: () => postJson<Invitation>(`/api/v1/invites/${ref}/accept`, {}),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: friendsKeys.all });
      void client.invalidateQueries({ queryKey: circleFeedKeys.all });
      void client.invalidateQueries({ queryKey: chatGroupsKeys.all });
    },
  });
}
