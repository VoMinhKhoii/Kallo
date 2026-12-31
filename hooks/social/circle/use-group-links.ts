import {
  type QueryClient,
  type QueryKey,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import { postJson, request } from '@/lib/api/client-fetch';
import type {
  LinkManagement,
  LinkPreview,
  LinkResponse,
  LinkState,
} from '@/lib/api/contracts/social/group-links';
import { chatGroupsKeys } from '@/lib/domain/social/query-keys';

function useLinkResource<State, Input>(
  path: string,
  queryKey: QueryKey,
  onChanged?: (client: QueryClient, input: Input) => void
) {
  const client = useQueryClient();
  const state = useQuery({
    queryKey,
    queryFn: ({ signal }) => request<State>(path, { signal }),
    retry: false,
    gcTime: 0,
    staleTime: 0,
  });
  const change = useMutation({
    mutationFn: (input: Input) => postJson<State>(path, input),
    onMutate: () => client.cancelQueries({ queryKey }),
    onSuccess: async (data, input) => {
      await client.cancelQueries({ queryKey });
      client.setQueryData(queryKey, data);
      onChanged?.(client, input);
    },
    onError: () => client.invalidateQueries({ queryKey }),
  });
  return { state, change };
}

export function useGroupLink(groupId: string) {
  const detail = chatGroupsKeys.detail(groupId);
  return useLinkResource<LinkState, LinkManagement>(
    '/api/v1/chat-groups/' + groupId + '/link',
    [...detail, 'link'],
    (client, input) => {
      if (input.action !== 'approve') return;
      void client.invalidateQueries({ queryKey: detail, exact: true });
      void client.invalidateQueries({ queryKey: chatGroupsKeys.lists() });
    }
  );
}

export function useGroupInvitation(code: string, viewerId: string) {
  return useLinkResource<LinkPreview, LinkResponse>(
    '/api/v1/groups/join/' + code,
    ['group-invitation', viewerId, code]
  );
}
