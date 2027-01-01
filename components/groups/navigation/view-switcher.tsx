'use client';

import { useTranslations } from 'next-intl';
import { useRef, useState } from 'react';
import { GroupInfo } from '@/components/groups/info/group-info';
import { CircleFeedLink } from '@/components/groups/navigation/circle-feed-link';
import { GroupNameLink } from '@/components/groups/navigation/group-name-link';
import { useCircleOutage } from '@/components/groups/outage/circle-outage-provider';
import { InlineRetry } from '@/components/shared/inline-retry/inline-retry';
import { ResponsiveModal } from '@/components/shared/responsive-modal';
import { useQueryRetry } from '@/hooks/recovery/use-query-retry';
import { useMyChatGroups } from '@/hooks/social/circle/use-chat-groups';
import { useFriendsFeedReadMarker } from '@/hooks/social/circle/use-friend-thread-feed';
import { useResetOnReveal } from '@/hooks/ui/use-reset-on-reveal';
import { usePathname } from '@/i18n/navigation';
import { cn } from '@/lib/core/ui/cn';
import { circleFeedSelection } from '@/lib/domain/social/circle-routes';

const PILL_BASE =
  'inline-flex items-center gap-[7px] whitespace-nowrap rounded-full ' +
  'px-4 py-2 font-sans-display text-[12.5px] transition-colors';
// Selected chip fills the whole pill with the sidebar's selected-item wash.
const PILL_ACTIVE = 'bg-kallo-hover font-semibold text-kallo-text';
const PILL_INACTIVE =
  'border border-kallo-border bg-card text-kallo-text-muted';

function UnreadDot() {
  return (
    <span
      aria-hidden="true"
      className="size-[7px] shrink-0 rounded-full bg-kallo-ink"
    />
  );
}

/** The Threads-style pill row atop /circle, replacing the old master-detail
 * sidebar. A standalone "All" pill links to the merged friends feed; a
 * bordered cluster holds one pill per named group. Creation lives in the
 * header CircleAddMenu, not here. Hidden entirely until you have at least one
 * group — with only "All" there is nothing to switch between. Unread dots
 * mirror the logic in FriendsRow (All) and GroupList (each group). */
export function ViewSwitcher() {
  const t = useTranslations('groups.switcher');
  const info = useTranslations('groups.info');
  const pathname = usePathname();
  const trigger = useRef<HTMLAnchorElement>(null);
  const [settings, setSettings] = useState<{ id: string; from: string } | null>(
    null
  );
  useResetOnReveal(() => setSettings(null));
  const selection = circleFeedSelection(pathname);
  const groupsQuery = useMyChatGroups();
  const { data: groups = [] } = groupsQuery;
  const { failed, retrying, retry } = useQueryRetry(groupsQuery);
  const { quiet } = useCircleOutage();
  const { data: readMarker } = useFriendsFeedReadMarker();

  const namedGroups = groups.filter((g) => g.kind === 'group');
  if (
    settings &&
    (settings.from !== pathname ||
      !namedGroups.some((g) => g.id === settings.id))
  ) {
    setSettings(null);
  }

  // This polled marker already covers every friend share, including meals
  // eaten on earlier days. Fetching the ambient wall here duplicated that
  // work and competed with the first feed load on the small DB pool.
  const latestSharedAt = readMarker?.latestSharedAt;

  // Defaults to false while the marker is still loading, to avoid a flash.
  const allUnread = Boolean(
    latestSharedAt &&
    readMarker &&
    new Date(latestSharedAt) > new Date(readMarker.lastReadAt)
  );

  // Nothing to switch between until there's a group (keep it visible on error
  // so the retry affordance isn't stranded).
  if (namedGroups.length === 0 && !failed) return null;

  return (
    <div className="mb-3 flex flex-wrap items-center gap-x-3">
      <nav
        aria-label={t('label')}
        className="flex max-w-full items-center gap-2 overflow-x-auto"
      >
        <CircleFeedLink
          href="/circle"
          aria-current={selection === 'all' ? 'page' : undefined}
          className={cn(
            PILL_BASE,
            selection === 'all' ? PILL_ACTIVE : PILL_INACTIVE
          )}
        >
          {allUnread && <UnreadDot />}
          {t('all')}
        </CircleFeedLink>

        {namedGroups.map((group) => {
          const active = selection === group.id;
          return (
            <GroupNameLink
              key={group.id}
              groupId={group.id}
              active={active}
              onOpen={(link) => {
                trigger.current = link;
                setSettings({ id: group.id, from: pathname });
              }}
              className={cn(
                PILL_BASE,
                'select-none [-webkit-touch-callout:none]',
                active ? PILL_ACTIVE : PILL_INACTIVE
              )}
            >
              {group.unread && <UnreadDot />}
              {group.title}
            </GroupNameLink>
          );
        })}
      </nav>
      <ResponsiveModal
        open={settings !== null}
        onOpenChange={(open) => {
          if (!open) setSettings(null);
        }}
        title={info('title')}
        returnFocusRef={trigger}
      >
        {settings && <GroupInfo key={settings.id} groupId={settings.id} />}
      </ResponsiveModal>
      {failed && !quiet && (
        <InlineRetry
          layout="adjacent"
          className="min-w-0"
          message={t('loadError')}
          onRetry={retry}
          isRetrying={retrying}
        />
      )}
    </div>
  );
}
