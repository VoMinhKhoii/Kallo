'use client';

import { Check, ChevronDown, ChevronRight } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { ResponsiveModal } from '@/components/shared/responsive-modal';
import { useMyChatGroups } from '@/hooks/social/circle/use-chat-groups';
import { usePathname } from '@/i18n/navigation';
import {
  circleFeedSelection,
  circleGroupHref,
} from '@/lib/domain/social/circle-routes';
import { CircleFeedLink } from './circle-feed-link';

export function GroupListButton() {
  const t = useTranslations('groups.switcher');
  const [open, setOpen] = useState(false);
  const { data } = useMyChatGroups();
  const selection = circleFeedSelection(usePathname());
  if (!data) return null;
  const groups = data.filter((item) => item.kind === 'group');
  const title = t('groupsCount', { count: groups.length });
  return (
    <ResponsiveModal
      title={title}
      open={open}
      onOpenChange={setOpen}
      trigger={
        <button
          type="button"
          className="inline-flex min-h-11 items-center gap-1 rounded-xl px-2 font-medium font-sans-display text-[13px] text-kallo-text hover:bg-kallo-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-kallo-accent"
        >
          {title}
          <ChevronDown
            aria-hidden="true"
            className="size-icon-small text-kallo-text-muted"
          />
        </button>
      }
      bodyClassName="px-3 pt-1 pb-[max(env(safe-area-inset-bottom),1rem)] font-sans-display md:px-4 md:pb-4"
    >
      {groups.length === 0 ? (
        <div className="space-y-1 px-2 py-4 text-center">
          <p className="font-medium text-kallo-text text-sm">{t('noGroups')}</p>
          <p className="text-kallo-text-muted text-sm">{t('startGroup')}</p>
        </div>
      ) : (
        <ul className="divide-y divide-kallo-border">
          {groups.map((group) => {
            const current = selection === group.id;
            const Icon = current ? Check : ChevronRight;
            return (
              <li key={group.id}>
                <CircleFeedLink
                  href={circleGroupHref(group.id)}
                  aria-current={current ? 'page' : undefined}
                  onClick={(event) => {
                    if (
                      !event.metaKey &&
                      !event.ctrlKey &&
                      !event.shiftKey &&
                      !event.altKey &&
                      event.button === 0
                    )
                      setOpen(false);
                  }}
                  className="flex min-h-12 items-center gap-3 rounded-xl px-2 py-3 font-medium text-kallo-text text-sm transition-colors hover:bg-kallo-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-kallo-accent"
                >
                  <span className="min-w-0 flex-1 wrap-anywhere">
                    {group.title}
                  </span>
                  {group.unread && (
                    <span className="size-[7px] shrink-0 rounded-full bg-kallo-ink">
                      <span className="sr-only">{t('unread')}</span>
                    </span>
                  )}
                  <Icon
                    aria-hidden="true"
                    className="size-icon-inline shrink-0 text-kallo-text-muted"
                  />
                </CircleFeedLink>
              </li>
            );
          })}
        </ul>
      )}
    </ResponsiveModal>
  );
}
