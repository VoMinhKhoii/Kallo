'use client';

import {
  ChevronRight,
  PanelRightClose,
  PanelRightOpen,
  UsersRound,
  UserPlus,
} from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { GroupAddPeople } from '@/components/groups/info/group-add-people';
import { GroupInfoPanel } from '@/components/groups/info/group-info-panel';
import { labelFor } from '@/components/groups/invite/profile-identity';
import { ResponsiveModal } from '@/components/shared/responsive-modal';
import { ProfileAvatar } from '@/components/shared/profile-avatar';
import { cn } from '@/lib/core/ui/cn';
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet';
import type { ChatGroupDetail } from '@/lib/actions/chat-groups/types';

const COLLAPSED_KEY = 'kallo-group-info-collapsed';
const STACK_LIMIT = 5;

function AddPeopleButton({ group }: { group: ChatGroupDetail }) {
  const t = useTranslations('groups.info');
  const [open, setOpen] = useState(false);
  return (
    <ResponsiveModal
      open={open}
      onOpenChange={setOpen}
      title={t('addPeople')}
      subtitle={group.name ?? undefined}
      trigger={
        <button
          type="button"
          className="inline-flex min-h-11 items-center gap-1.5 rounded-xl px-2 font-medium font-sans-display text-[13px] text-kallo-text transition-colors hover:bg-kallo-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-kallo-accent"
        >
          <UserPlus className="size-icon-inline" aria-hidden="true" />
          {t('addPeople')}
        </button>
      }
      bodyClassName="px-4 pt-1 pb-[max(env(safe-area-inset-bottom),1rem)] md:px-5 md:pt-4 md:pb-5"
    >
      <GroupAddPeople group={group} />
    </ResponsiveModal>
  );
}

export function GroupInfo({ group }: { group: ChatGroupDetail | undefined }) {
  const t = useTranslations('groups.info');
  const [collapsed, setCollapsed] = useState(false);
  const [slot, setSlot] = useState<HTMLElement | null>(null);

  // Both reads are client-only: the slot div exists after first paint, and
  // reading localStorage during render would desync SSR markup.
  useEffect(() => {
    setSlot(document.getElementById('circle-info-slot'));
    setCollapsed(localStorage.getItem(COLLAPSED_KEY) === '1');
  }, []);

  const toggleCollapsed = () => {
    setCollapsed((current) => {
      localStorage.setItem(COLLAPSED_KEY, current ? '0' : '1');
      return !current;
    });
  };

  if (!group)
    return (
      <div
        aria-hidden="true"
        className={cn('h-12 shrink-0', !collapsed && 'wide:hidden')}
      />
    );
  if (group.kind !== 'group') return null;

  const rail = (
    <div
      className="flex h-full min-h-0 flex-col rounded-xl border border-kallo-border/60 bg-card shadow-kallo-text/[0.03] shadow-sm transition-[width] duration-[220ms] ease-out"
      style={{ width: collapsed ? 56 : 304 }}
    >
      {collapsed ? (
        <div className="flex min-h-0 flex-1 flex-col items-center gap-3 py-3">
          <button
            type="button"
            aria-label={t('expand')}
            onClick={toggleCollapsed}
            className="flex size-8 items-center justify-center rounded-md text-kallo-text-muted transition-colors hover:bg-kallo-ink/[0.06] hover:text-kallo-text"
          >
            <PanelRightOpen className="size-icon-inline" />
          </button>
          <div className="flex min-h-0 flex-col items-center gap-2 overflow-hidden">
            {group.members.slice(0, STACK_LIMIT).map((member) => (
              <ProfileAvatar
                key={member.userId}
                avatarUrl={member.avatarUrl}
                label={labelFor(member)}
                className="size-8"
              />
            ))}
            {group.members.length > STACK_LIMIT && (
              <span className="font-sans-display text-[10px] text-kallo-text-muted">
                +{group.members.length - STACK_LIMIT}
              </span>
            )}
          </div>
        </div>
      ) : (
        <>
          <div className="flex shrink-0 items-center justify-end py-2 pr-2">
            <button
              type="button"
              aria-label={t('collapse')}
              onClick={toggleCollapsed}
              className="flex size-7 items-center justify-center rounded-md text-kallo-text-muted transition-colors hover:bg-kallo-ink/[0.06] hover:text-kallo-text"
            >
              <PanelRightClose className="size-icon-inline" />
            </button>
          </div>
          <GroupInfoPanel group={group} />
        </>
      )}
    </div>
  );

  return (
    <>
      <div
        className={cn(
          'mb-1 flex shrink-0 flex-wrap items-center justify-between gap-x-1',
          !collapsed && 'wide:hidden'
        )}
      >
        <Sheet>
          <SheetTrigger asChild>
            <button
              type="button"
              className="inline-flex min-h-11 items-center gap-1.5 rounded-xl px-2 font-medium font-sans-display text-[13px] text-kallo-text transition-colors hover:bg-kallo-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-kallo-accent"
            >
              <UsersRound aria-hidden="true" className="size-icon-inline" />
              {t('membersLabel', { count: group.members.length })}
              <ChevronRight
                aria-hidden="true"
                className="size-icon-small text-kallo-text-muted"
              />
            </button>
          </SheetTrigger>
          <SheetContent
            side="right"
            className="flex w-[88vw] max-w-[340px] flex-col gap-0 border-kallo-border/60 bg-card p-0"
          >
            <SheetHeader className="sr-only">
              <SheetTitle>{t('title')}</SheetTitle>
            </SheetHeader>
            <GroupInfoPanel group={group} />
          </SheetContent>
        </Sheet>
        <AddPeopleButton key={group.id} group={group} />
      </div>

      {/* Desktop: the rail renders into the layout's in-flow slot. */}
      {slot && createPortal(rail, slot)}
    </>
  );
}
