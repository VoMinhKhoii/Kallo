'use client';

import { useInfiniteQuery } from '@tanstack/react-query';
import { fetchNotifications } from '@/lib/domain/notifications/client';
import type { NotificationFeedPage } from '@/lib/domain/notifications/contracts';
import { notificationKeys } from '@/lib/domain/notifications/query-keys';

export function useNotificationFeed() {
  return useInfiniteQuery<NotificationFeedPage>({
    queryKey: notificationKeys.feed,
    queryFn: ({ pageParam }) =>
      fetchNotifications(pageParam as string | undefined),
    initialPageParam: undefined,
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
    staleTime: 30_000,
  });
}
