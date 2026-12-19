'use client';

import { useTranslations } from 'next-intl';
import { FeedEntry } from '@/components/groups/feed/feed-entry';
import { GroupGone } from '@/components/groups/group-gone';
import { GroupInfo } from '@/components/groups/info/group-info';
import { ThreadFeed } from '@/components/groups/thread-feed';
import { useOlderPages } from '@/hooks/pagination/use-older-pages';
import {
  useChatGroup,
  useGroupMealFeed,
  useMyChatGroups,
} from '@/hooks/social/circle/use-chat-groups';
import { useGroupAccessLost } from '@/hooks/social/circle/use-group-access-lost';

/** A group's meal feed with per-meal replies (stage 1 — no universal chat).
 * Logging happens through the AI meal bar in the Circle layout above. */
export function GroupFeed({ groupId }: { groupId: string }) {
  const t = useTranslations('groups.page');
  const detail = useChatGroup(groupId);
  const { data: group } = detail;
  const { data: groups } = useMyChatGroups();
  const feed = useGroupMealFeed(groupId);
  const { data, isPending, isFetching, refetch } = feed;
  const older = useOlderPages(feed, groupId);

  const feedRefused = useGroupAccessLost(feed);
  const detailRefused = useGroupAccessLost(detail);
  if (feedRefused || detailRefused) return <GroupGone />;

  const groupName =
    group?.name?.trim() ||
    groups?.find((listed) => listed.id === groupId)?.title?.trim();

  // Pages arrive newest-page-first, each page newest-entry-first — flattening
  // yields newest-first, exactly the order ThreadFeed renders.
  const items = (data?.pages ?? [])
    .flatMap((page) => page.entries)
    .map((entry) => ({
      id: entry.meal.shareId,
      timestamp: entry.meal.loggedAt,
      content: <FeedEntry entry={entry} />,
    }));

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <GroupInfo group={group} />
      <ThreadFeed
        entries={items}
        emptyPose="emptyAlt"
        emptyMessage={
          groupName
            ? t('groupNoActivity', { name: groupName })
            : t('groupNoActivityUnnamed')
        }
        isPending={isPending}
        isFetching={isFetching}
        refetch={() => refetch({ cancelRefetch: false })}
        older={older}
      />
    </div>
  );
}
