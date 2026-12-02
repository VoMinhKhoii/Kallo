'use client';

import {
  useInfiniteQuery,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import type { FriendsThreadFeedPage } from '@/lib/actions/groups/types';
import {
  fetchFriendsFeedReadMarker,
  fetchFriendsThreadFeed,
} from '@/lib/domain/social/circle-client';
import {
  friendsFeedReadMarkerKeys,
  friendsThreadFeedKeys,
} from '@/lib/domain/social/query-keys';

export function useFriendsThreadFeed() {
  const queryClient = useQueryClient();
  return useInfiniteQuery<FriendsThreadFeedPage>({
    queryKey: friendsThreadFeedKeys.all,
    queryFn: async ({ pageParam }) => {
      const page = await fetchFriendsThreadFeed(
        pageParam as string | undefined
      );
      if (pageParam === undefined) {
        queryClient.invalidateQueries({
          queryKey: friendsFeedReadMarkerKeys.all,
        });
      }
      return page;
    },
    initialPageParam: undefined,
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
    staleTime: 5 * 60_000,
  });
}

export function useFriendsFeedReadMarker() {
  return useQuery({
    queryKey: friendsFeedReadMarkerKeys.all,
    queryFn: fetchFriendsFeedReadMarker,
    refetchInterval: 30_000,
  });
}
