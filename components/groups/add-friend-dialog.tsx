'use client';

import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { useState } from 'react';
import { usePremiumGuard } from '@/components/billing/premium-guard-provider';
import { ResponsiveModal } from '@/components/shared/responsive-modal';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { CircleList } from './invite/circle-list';
import { CreateGroupForm } from './invite/create-group-form';
import { InviteLinkSection } from './invite/invite-link-section';

type DialogTab = 'friend' | 'group';

interface AddFriendDialogProps {
  /** The control that opens the dialog. Omit when driving `open` externally
   *  (e.g. from a dropdown-menu item). */
  trigger?: ReactNode;
  /** Which tab to open on each open. */
  defaultTab?: DialogTab;
  /** Controlled open state. When provided, the dialog is externally driven and
   *  `trigger` is optional. */
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}

/**
 * The invite surface, switching between two tabs:
 * - Add friend: your shareable link (with an editable end) plus your circle.
 *   No username, no search, no requests — people connect by opening your link
 *   and tapping Accept.
 * - Create group: name a group chat and add members from your circle (no
 *   invite-link path for groups — members must already be accepted friends).
 */
export function AddFriendDialog({
  trigger,
  defaultTab = 'friend',
  open: controlledOpen,
  onOpenChange,
}: AddFriendDialogProps) {
  const t = useTranslations('groups.invite');
  const tGroup = useTranslations('groups.createGroup');
  const { requirePremium } = usePremiumGuard();
  const [internalOpen, setInternalOpen] = useState(false);
  const [tab, setTab] = useState<DialogTab>(defaultTab);

  const isControlled = controlledOpen !== undefined;
  const open = isControlled ? controlledOpen : internalOpen;

  // Re-seed the tab on every open — the dialog stays mounted between opens, so
  // opening it from the "Create group" menu item must land on that tab each
  // time, not whatever tab the user last left it on.
  function handleOpenChange(next: boolean) {
    if (next) setTab(defaultTab);
    if (isControlled) onOpenChange?.(next);
    else setInternalOpen(next);
  }

  function selectTab(next: DialogTab) {
    if (next === 'group' && !requirePremium('unlimited_circle')) {
      handleOpenChange(false);
      return;
    }
    setTab(next);
  }

  return (
    <ResponsiveModal
      open={open}
      onOpenChange={handleOpenChange}
      trigger={trigger}
      title={tab === 'friend' ? t('title') : tGroup('title')}
      bodyClassName="px-4 pt-1 pb-[max(env(safe-area-inset-bottom),1rem)] md:px-[22px] md:pt-4 md:pb-[22px]"
    >
      <Tabs
        className="gap-4 font-sans-display"
        value={tab}
        activationMode="manual"
        onValueChange={(value) => selectTab(value as DialogTab)}
      >
        <TabsList className="w-full shrink-0 rounded-xl bg-kallo-track p-1 group-data-[orientation=horizontal]/tabs:h-11">
          <TabsTrigger
            value="friend"
            className="flex-1 rounded-lg py-1.5 font-medium font-sans-display text-[13px] text-kallo-text-muted transition-colors data-[state=active]:text-kallo-text data-[state=active]:shadow-sm data-[state=active]:ring-1 data-[state=active]:ring-kallo-border"
          >
            {t('tabAddFriend')}
          </TabsTrigger>
          <TabsTrigger
            value="group"
            className="flex-1 rounded-lg py-1.5 font-medium font-sans-display text-[13px] text-kallo-text-muted transition-colors data-[state=active]:text-kallo-text data-[state=active]:shadow-sm data-[state=active]:ring-1 data-[state=active]:ring-kallo-border"
          >
            {t('tabCreateGroup')}
          </TabsTrigger>
        </TabsList>

        <TabsContent value="friend" className="space-y-5">
          <InviteLinkSection />
          <div className="max-h-[40vh] overflow-y-auto">
            <CircleList />
          </div>
        </TabsContent>

        <TabsContent
          value="group"
          forceMount
          className="data-[state=inactive]:hidden"
        >
          <CreateGroupForm
            onCreated={() => handleOpenChange(false)}
            onAddFriend={() => setTab('friend')}
          />
        </TabsContent>
      </Tabs>
    </ResponsiveModal>
  );
}
