'use client';

import { UserPlus } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { AddFriendDialog } from '@/components/groups/add-friend-dialog';
import { FeedEntry } from '@/components/groups/feed/feed-entry';
import { ThreadFeed } from '@/components/groups/thread-feed';
import { Button } from '@/components/ui/button';
import { useOlderPages } from '@/hooks/pagination/use-older-pages';
import { useFriendsThreadFeed } from '@/hooks/social/circle/use-friend-thread-feed';
import { useFriends } from '@/hooks/social/circle/use-friends';
import { Link } from '@/i18n/navigation';

/** Right-pane detail for the combined Friends feed: every accepted friend's
 * shared meal plus the actor's own, merged into one feed, infinite-scrolled —
 * newest at the top, scrolling down loads earlier days. Replaces the old
 * per-friend 1:1 thread pages. */
export function FriendsFeed() {
  const t = useTranslations('groups.page');
  const feed = useFriendsThreadFeed();
  const { data, isPending, isFetching, refetch } = feed;
  const older = useOlderPages(feed, 'friends');

  // Pages arrive newest-page-first, each page newest-entry-first — flattening
  // in that order already yields one continuous newest→oldest sequence, which
  // is exactly the newest-first order ThreadFeed renders (newest at the top).
  const entries = (data?.pages ?? []).flatMap((page) => page.entries);
  const roster = useFriends({
    enabled: !isPending && !older.isFeedError && entries.length === 0,
  });
  const connected = roster.data?.some((member) => member.status === 'accepted');
  const items = entries.map((entry) => ({
    id: entry.meal.shareId,
    timestamp: entry.meal.loggedAt,
    content: <FeedEntry entry={entry} />,
  }));

  return (
    <ThreadFeed
      entries={items}
      emptyTitle={t('friendsEmptyTitle')}
      emptyMessage={t(connected ? 'firstShare' : 'friendsNoMealToday')}
      emptyAction={
        connected ? (
          <Button asChild size="sm" variant="ink">
            <Link href="/logging">{t('openLogging')}</Link>
          </Button>
        ) : roster.isPending ? null : (
          <AddFriendDialog
            trigger={
              <Button size="sm" variant="ink">
                <UserPlus className="size-icon-small" />
                {t('addFriend')}
              </Button>
            }
          />
        )
      }
      isPending={isPending}
      isFetching={isFetching}
      refetch={() => refetch({ cancelRefetch: false })}
      older={older}
    />
  );
}
