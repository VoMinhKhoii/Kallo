'use client';

import {
  type InfiniteData,
  useMutation,
  useQueryClient,
} from '@tanstack/react-query';
import {
  postMarkNotificationsRead,
  postMarkNotificationsSeen,
} from '@/lib/domain/notifications/client';
import type { NotificationFeedPage } from '@/lib/domain/notifications/contracts';
import { notificationKeys } from '@/lib/domain/notifications/query-keys';

type FeedCache = InfiniteData<NotificationFeedPage> | undefined;

export function useMarkNotificationsSeen() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (before: string) => postMarkNotificationsSeen(before),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: notificationKeys.badge });
      queryClient.invalidateQueries({ queryKey: notificationKeys.feed });
    },
  });
}

export function useMarkNotificationRead() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (ids: string[]) => postMarkNotificationsRead(ids),
    onMutate: async (ids: string[]) => {
      await queryClient.cancelQueries({ queryKey: notificationKeys.feed });
      const previous = queryClient.getQueryData<FeedCache>(
        notificationKeys.feed
      );
      queryClient.setQueryData<FeedCache>(notificationKeys.feed, (cache) =>
        cache ? markReadInCache(cache, ids) : cache
      );
      return { previous };
    },
    onError: (_error, _ids, context) => {
      if (context?.previous !== undefined) {
        queryClient.setQueryData<FeedCache>(notificationKeys.feed, (cache) =>
          cache ? context.previous : cache
        );
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: notificationKeys.badge });
    },
  });
}

function markReadInCache(
  cache: InfiniteData<NotificationFeedPage>,
  ids: string[]
): InfiniteData<NotificationFeedPage> {
  const targeted = new Set(ids);
  const now = new Date().toISOString();
  return {
    ...cache,
    pages: cache.pages.map((page) => ({
      ...page,
      items: page.items.map((item) =>
        targeted.has(item.id)
          ? { ...item, readAt: item.readAt ?? now, seenAt: item.seenAt ?? now }
          : item
      ),
    })),
  };
}
