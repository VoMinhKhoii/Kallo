'use client';

import { useTranslations } from 'next-intl';
import { RosterStatus } from '@/components/groups/member-picker/roster-status';
import { FriendRequestAction } from '@/components/groups/requests/friend-request-action';
import { SurfaceState } from '@/components/shared/surface-state/surface-state';
import { useFriendRoster } from '@/hooks/social/circle/use-friend-roster';
import { CIRCLE_CAST } from '@/lib/brand/illustrations/casts/circle';
import { FriendActions } from './friend-actions';
import { ProfileIdentity } from './profile-identity';

/** The signed-in user's accepted connections, each with Remove/Block actions
 * — the only friend-management surface now that the sidebar's Friends
 * section is one combined thread instead of a per-friend row list. */
export function CircleList() {
  const t = useTranslations('groups.circle');
  const roster = useFriendRoster();

  if (!roster.data) {
    return (
      <RosterStatus
        failed={roster.failed}
        retrying={roster.retrying}
        onRetry={roster.retry}
      />
    );
  }

  const circle = roster.data.filter((m) => m.status === 'accepted');

  const pending = roster.data.filter(
    (m) => m.status === 'pending' && m.direction
  );
  if (circle.length === 0 && pending.length === 0) {
    return (
      <SurfaceState
        cast={CIRCLE_CAST}
        compact
        kind="empty"
        subtitle={t('empty')}
        title={t('emptyTitle')}
      />
    );
  }

  return (
    <>
      {pending.length > 0 && (
        <section className="space-y-2">
          <h3 className="font-medium text-kallo-text-muted text-sm">
            {t('requestTitle', { count: pending.length })}
          </h3>
          <ul>
            {pending.map((edge) => (
              <li
                className="flex min-h-14 items-center justify-between gap-3"
                key={edge.friendshipId}
              >
                <ProfileIdentity profile={edge.profile} />
                <FriendRequestAction profile={edge.profile} edge={edge} />
              </li>
            ))}
          </ul>
        </section>
      )}
      {circle.length > 0 && (
        <section className="space-y-2">
          <h3 className="font-medium text-kallo-text-muted text-sm">
            {t('title', { count: circle.length })}
          </h3>
          <ul>
            {circle.map(({ profile, friendshipId }) => (
              <li
                key={friendshipId}
                className="flex min-h-14 items-center justify-between gap-3"
              >
                <ProfileIdentity profile={profile} />
                <FriendActions profile={profile} />
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
