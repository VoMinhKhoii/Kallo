'use client';

import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import type {
  ChatGroupDetail,
  ChatGroupIdentity,
  GroupMealFeedPage,
} from '@/lib/actions/chat-groups/types';
import {
  addGroupMembers,
  createChatGroup,
  fetchChatGroup,
  fetchGroupMealFeed,
  fetchMyChatGroups,
  leaveGroup,
  removeGroupMember,
  renameGroup,
} from '@/lib/domain/social/chat/client';
import { chatGroupsKeys } from '@/lib/domain/social/query-keys';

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

export function useChatGroup(groupId: string) {
  return useQuery<ChatGroupDetail>({
    queryKey: chatGroupsKeys.detail(groupId),
    queryFn: () => fetchChatGroup(groupId),
  });
}

export function useLeaveChatGroup() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (groupId: string) => leaveGroup(groupId),
    onSuccess: (_data, groupId) => {
      queryClient.cancelQueries({ queryKey: chatGroupsKeys.detail(groupId) });
      queryClient.removeQueries({ queryKey: chatGroupsKeys.detail(groupId) });
      queryClient.invalidateQueries({ queryKey: chatGroupsKeys.lists() });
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
    onSuccess: () => {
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
  return useInfiniteQuery<GroupMealFeedPage>({
    queryKey: chatGroupsKeys.feed(groupId),
    queryFn: async ({ pageParam }) => {
      const page = await fetchGroupMealFeed(
        groupId,
        pageParam as string | undefined
      );
      if (pageParam === undefined) {
        queryClient.invalidateQueries({ queryKey: chatGroupsKeys.lists() });
      }
      return page;
    },
    initialPageParam: undefined,
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
    staleTime: 5 * 60_000,
  });
}
