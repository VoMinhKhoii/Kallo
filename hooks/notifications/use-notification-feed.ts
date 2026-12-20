'use client';

import { useInfiniteQuery } from '@tanstack/react-query';
import { useProtectedRead } from '@/hooks/pagination/use-protected-read';
import { fetchNotifications } from '@/lib/domain/notifications/client';
import type { NotificationFeedPage } from '@/lib/domain/notifications/contracts';
import { notificationKeys } from '@/lib/domain/notifications/query-keys';

export function useNotificationFeed() {
  const { read, retry } = useProtectedRead(notificationKeys.feed);
  return useInfiniteQuery<NotificationFeedPage>({
    queryKey: notificationKeys.feed,
    queryFn: ({ pageParam }) =>
      read(() => fetchNotifications(pageParam as string | undefined)),
    retry,
    initialPageParam: undefined,
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
    staleTime: 30_000,
  });
}
