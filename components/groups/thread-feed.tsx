'use client';

import { useTranslations } from 'next-intl';
import { type ReactNode, useRef } from 'react';
import { CircleWallSkeleton } from '@/components/groups/circle-wall-skeleton';
import { CircleOutage } from '@/components/groups/outage/circle-outage';
import {
  groupByThreadDay,
  threadDayLabel,
} from '@/components/groups/timeline/thread-day';
import { OlderPagesFooter } from '@/components/shared/older-pages/older-pages-footer';
import { BoneAge } from '@/components/shared/placeholder/load-swap';
import { useLoadGate } from '@/components/shared/placeholder/use-load-gate';
import { SurfaceState } from '@/components/shared/surface-state/surface-state';
import type { OlderPages } from '@/hooks/pagination/use-older-pages';
import { useRegional } from '@/hooks/regional/use-regional';
import { CIRCLE_CAST } from '@/lib/brand/illustrations/casts/circle';

export interface ThreadFeedItem {
  id: string;
  timestamp: string;
  content: ReactNode;
}

interface ThreadFeedProps {
  /** Newest-first — the render order (feed convention: newest at the top). */
  entries: ThreadFeedItem[];
  composer?: ReactNode;
  /** Shown centered when the feed is empty. `emptyMessage` is the supporting
   *  line; pass `emptyTitle`/`emptyPose`/`emptyAction` for the fuller state. */
  emptyMessage: string;
  emptyTitle?: string;
  /** Which capybara stands in for the emptiness — the telescope by default,
   *  the box for a scope that already has its own first pose on screen. */
  emptyPose?: 'empty' | 'emptyAlt';
  emptyAction?: ReactNode;
  isPending: boolean;
  isFetching: boolean;
  refetch: () => Promise<unknown>;
  older: OlderPages;
}

/** Shared infinite-scroll feed body for FriendsFeed/GroupFeed. Renders as flat
 * Threads-style posts inside one bordered panel: each entry is a FeedEntry row,
 * hairline-separated, left-aligned, with hairline day separators. Newest sits
 * at the top (feed convention); a sentinel below the oldest entry loads older
 * shares as it scrolls into view — older content appends at the bottom, so no
 * scroll-anchoring is needed. */
export function ThreadFeed({
  entries,
  composer,
  emptyMessage,
  emptyTitle,
  emptyPose = 'empty',
  emptyAction,
  isPending,
  isFetching,
  refetch,
  older,
}: ThreadFeedProps) {
  const t = useTranslations('groups.wall');
  const regional = useRegional();
  const containerRef = useRef<HTMLDivElement>(null);

  const gate = useLoadGate(isPending && !older.isFeedError ? undefined : true);

  if (older.isFeedError) {
    return <CircleOutage onRetry={refetch} isRetrying={isFetching} />;
  }

  if (!gate.shown) {
    return (
      <BoneAge ms={gate.age}>
        <CircleWallSkeleton />
      </BoneAge>
    );
  }

  // Phones set each day's entries on a white card under a left-aligned day
  // title, as the Flutter Circle feed does; from md the group is unstyled and
  // the day reads as the centered hairline divider.
  const days = groupByThreadDay(entries);

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {composer}
      <div
        ref={containerRef}
        className="min-h-0 flex-1 overflow-y-auto [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {entries.length > 0 ? (
          <>
            {days.map((day) => (
              <section key={day.key}>
                <h2 className="flex items-center gap-2.5 px-1 pt-2 pb-2 font-sans-display text-[15px] text-kallo-text-muted md:px-4 md:pt-5 md:pb-3 md:text-[11px] md:text-kallo-text-muted">
                  <span className="hidden h-px flex-1 bg-kallo-border md:block" />
                  {threadDayLabel(
                    day.timestamp,
                    regional,
                    t('todayLabel'),
                    t('yesterdayLabel')
                  )}
                  <span className="hidden h-px flex-1 bg-kallo-border md:block" />
                </h2>
                <div className="overflow-hidden rounded-2xl bg-card md:rounded-none md:bg-transparent">
                  {day.items.map((entry) => (
                    <div
                      key={entry.id}
                      className="border-kallo-border border-b p-4 last:border-b-0"
                    >
                      {entry.content}
                    </div>
                  ))}
                </div>
              </section>
            ))}
            <OlderPagesFooter
              older={older}
              rootRef={containerRef}
              loadingLabel={t('loadingMore')}
              errorLabel={t('loadMoreError')}
            />
          </>
        ) : (
          <div className="flex h-full items-center justify-center">
            <SurfaceState
              action={emptyAction}
              cast={CIRCLE_CAST}
              kind={emptyPose}
              subtitle={emptyTitle ? emptyMessage : undefined}
              title={emptyTitle ?? emptyMessage}
            />
          </div>
        )}
      </div>
    </div>
  );
}
