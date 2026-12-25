import type { InfiniteData, QueryClient } from '@tanstack/react-query';
import { ApiError } from '@/lib/core/errors/client';
import type { NotificationFeedPage } from '@/lib/domain/notifications/contracts';
import {
  inviteOutcomeKeys,
  notificationKeys,
} from '@/lib/domain/notifications/query-keys';

export type InviteOutcome = 'accepted' | 'dismissed';

export interface SettledInvite {
  outcome: InviteOutcome;
  newestOfferAt: string;
}

function newestOfferAt(
  queryClient: QueryClient,
  inviteId: string
): string | null {
  const feed = queryClient.getQueryData<InfiniteData<NotificationFeedPage>>(
    notificationKeys.feed
  );
  let newest: string | null = null;
  for (const item of feed?.pages.flatMap((page) => page.items) ?? []) {
    if (item.type !== 'share.invite' || item.objectId !== inviteId) continue;
    if (!newest || item.createdAt > newest) newest = item.createdAt;
  }
  return newest;
}

export function inviteIsGone(error: unknown): boolean {
  return error instanceof ApiError && error.status === 404;
}

export function trackInviteOutcome(
  client: QueryClient,
  success: InviteOutcome
) {
  return {
    onMutate: (id: string) => newestOfferAt(client, id),
    onSettled(
      _data: unknown,
      error: unknown,
      id: string,
      offeredAt: string | null | undefined
    ) {
      if (!offeredAt || (error && !inviteIsGone(error))) return;
      client.setQueryData<SettledInvite>(
        inviteOutcomeKeys.detail(id),
        (last) =>
          last && last.newestOfferAt >= offeredAt
            ? last
            : {
                outcome: error ? 'dismissed' : success,
                newestOfferAt: offeredAt,
              }
      );
    },
  };
}
