'use client';

import { skipToken, useQuery } from '@tanstack/react-query';
import type {
  InviteOutcome,
  SettledInvite,
} from '@/lib/domain/notifications/invite-outcomes/invite-outcomes';
import { inviteOutcomeKeys } from '@/lib/domain/notifications/query-keys';

export function useInviteOutcome(
  inviteId: string | null,
  offeredAt: string
): InviteOutcome | null {
  const { data } = useQuery<SettledInvite>({
    queryKey: inviteOutcomeKeys.detail(inviteId ?? ''),
    queryFn: skipToken,
  });
  return data && offeredAt <= data.newestOfferAt ? data.outcome : null;
}
