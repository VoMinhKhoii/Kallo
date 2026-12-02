'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { fetchShareThread } from '@/lib/domain/social/circle-client';
import { findEntryInFeeds } from '@/lib/domain/social/feed/feed-cache';
import type { SharedMealEntry } from '@/lib/domain/social/feed/meal-feed';
import { shareThreadKeys } from '@/lib/domain/social/query-keys';

export function useShareThread(shareId: string) {
  const queryClient = useQueryClient();
  const seeded = () => findEntryInFeeds(queryClient, shareId);

  return useQuery<{ entry: SharedMealEntry } | null>({
    queryKey: shareThreadKeys.detail(shareId),
    queryFn: () => fetchShareThread(shareId),
    initialData: () => {
      const found = seeded();
      return found ? { entry: found.entry } : undefined;
    },
    initialDataUpdatedAt: () => seeded()?.dataUpdatedAt,
    staleTime: 5 * 60_000,
  });
}
