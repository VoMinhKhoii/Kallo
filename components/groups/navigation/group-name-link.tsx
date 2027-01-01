'use client';

import { useTranslations } from 'next-intl';
import { type ReactNode, useCallback, useEffect, useRef } from 'react';
import { isPlainClick } from '@/lib/core/ui/plain-click';
import { circleGroupHref } from '@/lib/domain/social/circle-routes';
import { CircleFeedLink } from './circle-feed-link';

export function GroupNameLink({
  groupId,
  active,
  children,
  className,
  onOpen,
}: {
  groupId: string;
  active: boolean;
  children: ReactNode;
  className: string;
  onOpen: (link: HTMLAnchorElement) => void;
}) {
  const t = useTranslations('groups.info');
  const hold = useRef<{ timer: number; x: number; y: number } | null>(null);
  const ignoreClick = useRef(false);

  const cancelHold = useCallback(() => {
    if (!hold.current) return;
    window.clearTimeout(hold.current.timer);
    hold.current = null;
  }, []);
  useEffect(() => cancelHold, [cancelHold]);

  return (
    <CircleFeedLink
      href={circleGroupHref(groupId)}
      aria-current={active ? 'page' : undefined}
      aria-haspopup={active ? 'dialog' : undefined}
      title={active ? t('expand') : undefined}
      className={className}
      onPointerDown={(event) => {
        cancelHold();
        ignoreClick.current = false;
        if (!event.isPrimary || !isPlainClick(event)) return;
        const link = event.currentTarget;
        hold.current = {
          x: event.clientX,
          y: event.clientY,
          timer: window.setTimeout(() => {
            hold.current = null;
            ignoreClick.current = true;
            onOpen(link);
          }, 500),
        };
      }}
      onPointerMove={(event) => {
        if (!hold.current) return;
        const { x, y } = hold.current;
        if (Math.hypot(event.clientX - x, event.clientY - y) > 10) {
          ignoreClick.current = true;
          cancelHold();
        }
      }}
      onPointerLeave={cancelHold}
      onPointerCancel={cancelHold}
      onPointerUp={cancelHold}
      onContextMenu={(event) => {
        if (hold.current || ignoreClick.current) event.preventDefault();
      }}
      onClick={(event) => {
        if (ignoreClick.current && event.detail > 0) {
          event.preventDefault();
          ignoreClick.current = false;
        } else if (active && isPlainClick(event)) {
          event.preventDefault();
          onOpen(event.currentTarget);
        }
      }}
    >
      {children}
    </CircleFeedLink>
  );
}
