'use client';

import { useFriends } from '@/hooks/social/circle/use-friends';
import { keptQueryData } from '@/lib/core/errors/kept-query-data';

export function useFriendRoster() {
  const query = useFriends({ staleTime: 0 });
  const kept = keptQueryData(query);
  const unavailable = query.isPaused || query.isError;
  const refreshFailed = kept.data !== undefined && unavailable;

  return {
    data: kept.data,
    failed: kept.failed || (kept.data === undefined && unavailable),
    refreshFailed,
    retrying: refreshFailed ? query.isFetching : kept.retrying,
    settled: !query.isFetching && !unavailable,
    retry: () => void query.refetch(),
  };
}
