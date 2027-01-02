'use client';

import { useFriends } from '@/hooks/social/circle/use-friends';
import { keptQueryData } from '@/lib/core/errors/kept-query-data';

export function useFriendRoster() {
  const query = useFriends({ staleTime: 0 });
  const kept = keptQueryData(query);
  const refreshFailed = kept.data !== undefined && query.isError;

  return {
    data: kept.data,
    failed: kept.failed,
    refreshFailed,
    retrying: refreshFailed ? query.isFetching : kept.retrying,
    settled: !query.isFetching && !query.isError,
    retry: () => void query.refetch(),
  };
}
