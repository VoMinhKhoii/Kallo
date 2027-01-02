'use client';

import {
  type QueryClient,
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { useProtectedRead } from '@/hooks/pagination/use-protected-read';
import type {
  ChatGroupDetail,
  ChatGroupIdentity,
  GroupMealFeedPage,
} from '@/lib/actions/chat-groups/types';
import type { GroupLink } from '@/lib/api/contracts/social/invites';
import {
  addGroupMembers,
  createChatGroup,
  disbandGroup,
  fetchChatGroup,
  fetchGroupMealFeed,
  fetchMyChatGroups,
  leaveGroup,
  removeGroupMember,
  renameGroup,
} from '@/lib/domain/social/chat/client';
import {
  chatGroupsKeys,
  shareThreadKeys,
} from '@/lib/domain/social/query-keys';

export function useMyChatGroups() {
  const timezoneOffset = new Date().getTimezoneOffset();
  return useQuery<ChatGroupIdentity[]>({
    queryKey: chatGroupsKeys.list(timezoneOffset),
    queryFn: () => fetchMyChatGroups(timezoneOffset),
  });
}

export function useCreateChatGroup() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: { name: string; memberUserIds: string[] }) =>
      createChatGroup(input),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: chatGroupsKeys.all });
    },
  });
}

function rereadGroup(client: QueryClient, groupId: string) {
  const detail = { queryKey: chatGroupsKeys.detail(groupId), exact: true };
  void client.invalidateQueries(detail);
  void client.invalidateQueries({ queryKey: chatGroupsKeys.lists() });
  void client.invalidateQueries({ queryKey: shareThreadKeys.all });
}

export function useDisbandChatGroup(groupId: string) {
  const client = useQueryClient();
  const t = useTranslations('groups.info');
  return useMutation({
    mutationFn: () => disbandGroup(groupId),
    onSuccess: async () => {
      const detail = { queryKey: chatGroupsKeys.detail(groupId) };
      const lists = { queryKey: chatGroupsKeys.lists() };
      await Promise.all([
        client.cancelQueries(detail),
        client.cancelQueries(lists),
      ]);
      toast.dismiss('delete-group-' + groupId);
      client.removeQueries(detail);
      client.removeQueries({ queryKey: shareThreadKeys.all });
      client.setQueriesData<ChatGroupIdentity[]>(lists, (current) =>
        current?.filter((g) => g.id !== groupId)
      );
      void client.invalidateQueries(lists);
    },
    onError: (error) => {
      console.error('Could not delete group', error);
      toast.error(t('disbandError'), { id: 'delete-group-' + groupId });
      rereadGroup(client, groupId);
    },
  });
}

export function useChatGroup(groupId: string) {
  const { read, retry } = useProtectedRead(
    chatGroupsKeys.detail(groupId),
    chatGroupsKeys.feed(groupId)
  );
  return useQuery<ChatGroupDetail>({
    queryKey: chatGroupsKeys.detail(groupId),
    queryFn: () => read(() => fetchChatGroup(groupId)),
    retry,
  });
}

export function useLeaveChatGroup() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      groupId,
      newOwnerUserId,
    }: {
      groupId: string;
      newOwnerUserId?: string;
    }) => leaveGroup(groupId, newOwnerUserId),
    onError: (_error, { groupId }) => rereadGroup(queryClient, groupId),
    onSuccess: (_data, { groupId }) => {
      queryClient.cancelQueries({ queryKey: chatGroupsKeys.detail(groupId) });
      queryClient.removeQueries({ queryKey: chatGroupsKeys.detail(groupId) });
      queryClient.removeQueries({ queryKey: shareThreadKeys.all });
      const lists = { queryKey: chatGroupsKeys.lists() };
      queryClient.cancelQueries(lists);
      queryClient.setQueriesData<ChatGroupIdentity[]>(lists, (groups) =>
        groups?.filter((group) => group.id !== groupId)
      );
      queryClient.invalidateQueries(lists);
    },
  });
}

export function useAddGroupMembers(groupId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (memberUserIds: string[]) =>
      addGroupMembers(groupId, memberUserIds),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: chatGroupsKeys.detail(groupId),
      });
      queryClient.invalidateQueries({ queryKey: chatGroupsKeys.lists() });
    },
  });
}

export function useRemoveGroupMember(groupId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (memberUserId: string) =>
      removeGroupMember(groupId, memberUserId),
    onError: () =>
      queryClient.invalidateQueries({ queryKey: chatGroupsKeys.link(groupId) }),
    onSuccess: () => {
      queryClient.setQueryData<GroupLink>(
        chatGroupsKeys.link(groupId),
        (current) => current && { link: null }
      );
      queryClient.invalidateQueries({ queryKey: shareThreadKeys.all });
      queryClient.invalidateQueries({
        queryKey: chatGroupsKeys.detail(groupId),
      });
      queryClient.invalidateQueries({ queryKey: chatGroupsKeys.lists() });
    },
  });
}

export function useRenameGroup(groupId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (name: string) => renameGroup(groupId, name),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: chatGroupsKeys.detail(groupId),
      });
      queryClient.invalidateQueries({ queryKey: chatGroupsKeys.lists() });
    },
  });
}

export function useGroupMealFeed(groupId: string) {
  const queryClient = useQueryClient();
  const { read, retry } = useProtectedRead(
    chatGroupsKeys.feed(groupId),
    chatGroupsKeys.detail(groupId)
  );
  return useInfiniteQuery<GroupMealFeedPage>({
    queryKey: chatGroupsKeys.feed(groupId),
    queryFn: async ({ pageParam }) => {
      const page = await read(() =>
        fetchGroupMealFeed(groupId, pageParam as string | undefined)
      );
      if (pageParam === undefined) {
        queryClient.invalidateQueries({ queryKey: chatGroupsKeys.lists() });
      }
      return page;
    },
    retry,
    initialPageParam: undefined,
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
    staleTime: 5 * 60_000,
  });
}
