'use client';

import {
  type InfiniteData,
  type QueryClient,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import { useEffect, useRef } from 'react';
import { fetchNotificationBadge } from '@/lib/domain/notifications/client';
import type { NotificationFeedPage } from '@/lib/domain/notifications/contracts';
import { notificationKeys } from '@/lib/domain/notifications/query-keys';

export function useNotificationBadge() {
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: notificationKeys.badge,
    queryFn: fetchNotificationBadge,
    staleTime: 30_000,
    refetchInterval: 30_000,
  });

  const badge = query.data;
  const previousActivityAt = useRef<string | null | undefined>(undefined);
  const heldWatermark = useRef<string | null>(null);

  useEffect(() => {
    if (!badge) return;
    const invalidateFeed = () => {
      heldWatermark.current = null;
      queryClient.invalidateQueries({ queryKey: notificationKeys.feed });
    };
    const previous = previousActivityAt.current;
    previousActivityAt.current = badge.latestActivityAt;

    if (previous === undefined) {
      const newest = newestCachedActivity(queryClient);
      if (newest === undefined) {
        heldWatermark.current = badge.latestActivityAt;
      } else if (isNewer(badge.latestActivityAt, newest)) {
        invalidateFeed();
      }
    } else if (previous !== badge.latestActivityAt) {
      invalidateFeed();
    }

    return queryClient.getQueryCache().subscribe(() => {
      const held = heldWatermark.current;
      if (held === null) return;
      const newest = newestCachedActivity(queryClient);
      if (newest === undefined) return;
      heldWatermark.current = null;
      if (isNewer(held, newest)) {
        queryClient.invalidateQueries({ queryKey: notificationKeys.feed });
      }
    });
  }, [badge, queryClient]);

  return query;
}

function newestCachedActivity(queryClient: QueryClient): number | undefined {
  const cached = queryClient.getQueryData<InfiniteData<NotificationFeedPage>>(
    notificationKeys.feed
  );
  if (!cached?.pages.length) return undefined;
  return Math.max(
    Number.NEGATIVE_INFINITY,
    ...cached.pages.flatMap((page) =>
      page.items.map((item) => Date.parse(item.updatedAt))
    )
  );
}

const isNewer = (watermark: string | null, newestCached: number): boolean =>
  watermark !== null && Date.parse(watermark) > newestCached;

export function useUnseenNotificationCount(): number {
  const { data } = useNotificationBadge();
  return data?.unseen ?? 0;
}
