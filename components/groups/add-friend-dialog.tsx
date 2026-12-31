'use client';

import { useTranslations } from 'next-intl';
import { type ReactNode, useState } from 'react';
import { ResponsiveModal } from '@/components/shared/responsive-modal';
import { CircleList } from './invite/circle-list';
import { CreateGroupForm } from './invite/create-group-form';
import { InviteLinkSection } from './invite/invite-link-section';

type InviteAction = 'friend' | 'group';

type AddFriendDialogProps =
  | { trigger: ReactNode }
  | { action: InviteAction; onChange: (action: InviteAction | null) => void };

export function AddFriendDialog(props: AddFriendDialogProps) {
  const t = useTranslations('groups');
  const [open, setOpen] = useState(false);
  const controlled = 'action' in props;
  const group = controlled && props.action === 'group';

  return (
    <ResponsiveModal
      open={controlled || open}
      onOpenChange={(next) => {
        if (!controlled) setOpen(next);
        else if (!next) props.onChange(null);
      }}
      trigger={controlled ? undefined : props.trigger}
      title={group ? t('createGroup.title') : t('invite.title')}
      bodyClassName="px-4 pt-1 pb-[max(env(safe-area-inset-bottom),1rem)] md:px-[22px] md:pt-4 md:pb-[22px]"
    >
      {group ? (
        <CreateGroupForm
          onCreated={() => props.onChange(null)}
          onAddFriend={() => props.onChange('friend')}
        />
      ) : (
        <div className="space-y-5 font-sans-display">
          <InviteLinkSection />
          <div className="max-h-[40vh] overflow-y-auto">
            <CircleList />
          </div>
        </div>
      )}
    </ResponsiveModal>
  );
}
