'use client';

import { useTranslations } from 'next-intl';
import { CircleError } from '@/components/groups/circle-error';
import { SurfaceState } from '@/components/shared/surface-state/surface-state';
import { Skeleton } from '@/components/ui/skeleton';
import { useFriends } from '@/hooks/social/circle/use-friends';
import { CIRCLE_CAST } from '@/lib/brand/illustrations/casts/circle';
import { FriendActions } from './friend-actions';
import { ProfileIdentity } from './profile-identity';

/** The signed-in user's accepted connections, each with Remove/Block actions
 * — the only friend-management surface now that the sidebar's Friends
 * section is one combined thread instead of a per-friend row list. */
export function CircleList() {
  const t = useTranslations('groups.circle');
  const {
    data: members = [],
    isLoading,
    isError,
    isFetching,
    refetch,
  } = useFriends();

  if (isLoading) return <Skeleton className="h-40 rounded-xl" />;
  if (isError) {
    return (
      <CircleError
        compact
        isRetrying={isFetching}
        onRetry={() => void refetch()}
      />
    );
  }

  const circle = members.filter((m) => m.status === 'accepted');

  if (circle.length === 0) {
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
    <section className="space-y-2">
      <h3 className="font-medium text-kallo-text-muted text-sm">
        {t('title', { count: circle.length })}
      </h3>
      <ul className="divide-y divide-kallo-border">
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
  );
}
