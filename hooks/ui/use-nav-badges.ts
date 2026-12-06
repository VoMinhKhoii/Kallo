'use client';

import type { NavItemId } from '@/components/app/navigation/nav-items';
import { useUnseenNotificationCount } from '@/hooks/notifications/use-notification-badge';
import { useMealShareInviteCount } from '@/hooks/social/sharing/use-meal-share-invites';

export function useNavBadgeCounts(): Partial<Record<NavItemId, number>> {
  const inviteCount = useMealShareInviteCount();
  const unseenCount = useUnseenNotificationCount();
  return { groups: inviteCount, activity: unseenCount };
}
