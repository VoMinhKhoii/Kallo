import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { postJson, request } from '@/lib/api/client-fetch';
import type {
  LinkManagement,
  LinkPreview,
  LinkResponse,
  LinkState,
} from '@/lib/api/contracts/social/group-links';
import { chatGroupsKeys } from '@/lib/domain/social/query-keys';

export function useGroupLink(groupId: string) {
  const path = '/api/v1/chat-groups/' + groupId + '/link';
  const queryKey = [...chatGroupsKeys.detail(groupId), 'link'];
  const client = useQueryClient();
  const state = useQuery({
    queryKey,
    queryFn: ({ signal }) => request<LinkState>(path, { signal }),
    retry: false,
    gcTime: 0,
    staleTime: 0,
  });
  const change = useMutation({
    mutationFn: (input: LinkManagement) => postJson<LinkState>(path, input),
    onMutate: () => client.cancelQueries({ queryKey }),
    onSuccess: async (data, input) => {
      await client.cancelQueries({ queryKey });
      client.setQueryData(queryKey, data);
      if (input.action === 'approve') {
        void client.invalidateQueries({
          queryKey: chatGroupsKeys.detail(groupId),
          exact: true,
        });
        void client.invalidateQueries({ queryKey: chatGroupsKeys.lists() });
      }
    },
    onError: () => client.invalidateQueries({ queryKey }),
  });
  return { state, change };
}

export function useGroupInvitation(code: string, viewerId: string) {
  const path = '/api/v1/groups/join/' + code;
  const queryKey = ['group-invitation', viewerId, code];
  const client = useQueryClient();
  const state = useQuery({
    queryKey,
    queryFn: ({ signal }) => request<LinkPreview>(path, { signal }),
    retry: false,
    gcTime: 0,
    staleTime: 0,
  });
  const change = useMutation({
    mutationFn: (input: LinkResponse) => postJson<LinkPreview>(path, input),
    onMutate: () => client.cancelQueries({ queryKey }),
    onSuccess: async (data) => {
      await client.cancelQueries({ queryKey });
      client.setQueryData(queryKey, data);
    },
    onError: () => client.invalidateQueries({ queryKey }),
  });
  return { state, change };
}
