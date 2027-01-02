'use client';

import { Copy, Ellipsis, EyeOff } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { type ReactNode, useRef, useState } from 'react';
import { usePremiumGuard } from '@/components/billing/premium-guard-provider';
import { StopSharingDialog } from '@/components/groups/feed/stop-sharing-dialog';
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuTrigger,
} from '@/components/ui/context-menu';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { useLogSharedMeal } from '@/hooks/social/sharing/use-log-shared-meal';
import type { CircleFeedEntry } from '@/lib/actions/groups/types';

export function FeedEntryMenu({
  entry: { isSelf, meal },
  children,
}: {
  entry: CircleFeedEntry;
  children: ReactNode;
}) {
  const t = useTranslations('groups.feed');
  const share = useTranslations('groups.shareControl');
  const logSharedMeal = useLogSharedMeal();
  const { requirePremium } = usePremiumGuard();
  const [stopping, setStopping] = useState(false);
  const more = useRef<HTMLButtonElement>(null);

  if (!isSelf && meal.entryMode === 'cheat') return children;

  const pick = () => {
    if (isSelf) setStopping(true);
    else if (!logSharedMeal.isPending && requirePremium('copy_split'))
      logSharedMeal.mutate({ shareId: meal.shareId, factor: 1 });
  };
  const keepFocusForDialog = (event: Event) => {
    if (stopping) event.preventDefault();
  };
  const row = (
    <>
      {isSelf ? <EyeOff aria-hidden="true" /> : <Copy aria-hidden="true" />}
      {isSelf ? share('stop') : t('logCopy')}
    </>
  );

  return (
    <>
      <ContextMenu modal={false}>
        <ContextMenuTrigger
          asChild
          onTouchEnd={(event) => {
            if (event.currentTarget.dataset.state === 'open')
              event.preventDefault();
          }}
        >
          <div className="group/post relative pointer-coarse:select-none">
            {children}
            <DropdownMenu modal={false}>
              <DropdownMenuTrigger asChild>
                <button
                  ref={more}
                  type="button"
                  aria-label={t('more')}
                  className="absolute -top-1.5 right-0 flex size-8 items-center justify-center rounded-full text-kallo-text-muted opacity-0 transition-opacity hover:bg-kallo-hover hover:text-kallo-text focus-visible:opacity-100 group-hover/post:opacity-100 data-[state=open]:opacity-100 pointer-coarse:hidden"
                >
                  <Ellipsis className="size-icon-action" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent
                align="end"
                onCloseAutoFocus={keepFocusForDialog}
              >
                <DropdownMenuItem onSelect={pick}>{row}</DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </ContextMenuTrigger>
        <ContextMenuContent onCloseAutoFocus={keepFocusForDialog}>
          <ContextMenuItem onSelect={pick}>{row}</ContextMenuItem>
        </ContextMenuContent>
      </ContextMenu>
      {isSelf && (
        <StopSharingDialog
          mealId={meal.mealId}
          open={stopping}
          onOpenChange={setStopping}
          returnFocusRef={more}
        />
      )}
    </>
  );
}
