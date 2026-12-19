'use client';

import { useMemo } from 'react';
import { useFriends } from '@/hooks/social/circle/use-friends';
import type { CircleMember } from '@/lib/actions/groups/types';
import { isAccessLoss } from '@/lib/core/errors/kept-query-data';

export function useShareRoster(open: boolean, seated: readonly CircleMember[]) {
  const query = useFriends({ enabled: open });
  const accessLost = query.isError && isAccessLoss(query.error);

  const friends = useMemo(
    () =>
      accessLost
        ? []
        : (query.data ?? []).filter((m) => m.status === 'accepted'),
    [query.data, accessLost]
  );

  const keepsDraft = seated.length > 0 && !accessLost;
  const verified = query.isSuccess && !query.isFetching;
  const missing = verified
    ? seated.filter(
        (s) => !friends.some((f) => f.profile.userId === s.profile.userId)
      )
    : [];

  return {
    accessLost,
    friends,
    isPending: query.isPending,
    isError: query.isError,
    keepsDraft,
    refreshFailed: keepsDraft && query.isError,
    retrying: query.isFetching,
    missing,
    canShare: seated.length > 0 && verified && missing.length === 0,
    retry: () => {
      if (!query.isFetching) void query.refetch();
    },
  };
}
