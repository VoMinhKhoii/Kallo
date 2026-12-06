'use client';

import { useQuery } from '@tanstack/react-query';
import type { CircleFeedEntry } from '@/lib/actions/groups/types';
import { fetchCircleFeed } from '@/lib/domain/social/circle-client';
import { circleFeedKeys } from '@/lib/domain/social/query-keys';

const FEED_POLL_INTERVAL_MS = 30_000;

export function useCircleFeed() {
  const timezoneOffset = new Date().getTimezoneOffset();

  return useQuery<CircleFeedEntry[]>({
    queryKey: [...circleFeedKeys.all, timezoneOffset],
    queryFn: () => fetchCircleFeed(timezoneOffset),
    refetchInterval: FEED_POLL_INTERVAL_MS,
  });
}
