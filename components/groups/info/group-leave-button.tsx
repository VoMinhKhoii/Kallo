'use client';

import { LogOut } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { toast } from 'sonner';
import { ConfirmDialog } from '@/components/shared/confirm-dialog/confirm-dialog';
import { useLeaveChatGroup } from '@/hooks/social/circle/use-chat-groups';
import { usePathname, useRouter } from '@/i18n/navigation';
import type { ChatGroupDetail } from '@/lib/actions/chat-groups/types';
import { circleGroupHref } from '@/lib/domain/social/circle-routes';

/** The quiet leave action at the bottom of the group-info panel; confirmation
 * stays explicit because leaving immediately revokes access. */
export function GroupLeaveButton({ group }: { group: ChatGroupDetail }) {
  const t = useTranslations('groups.feed');
  const members = group.members.filter((m) => m.role === 'member');
  const transfer =
    group.kind === 'group' && group.myRole === 'owner' && members.length > 0;
  const candidates = transfer
    ? members.filter((member) => !member.blockedByMe)
    : [];
  if (transfer && !candidates.length)
    return (
      <p className="px-3 py-2 text-kallo-text-muted text-sm">
        {t('transferNone')}
      </p>
    );
  return (
    <LeaveAction
      key={`${group.id}-${transfer}`}
      groupId={group.id}
      candidates={candidates}
    />
  );
}

function LeaveAction({
  groupId,
  candidates,
}: {
  groupId: string;
  candidates: ChatGroupDetail['members'];
}) {
  const t = useTranslations('groups.feed');
  const router = useRouter();
  const pathname = usePathname();
  const leave = useLeaveChatGroup();
  const [choice, setChoice] = useState('');
  const transfer = candidates.length > 0;
  const selected = candidates.find((member) => member.userId === choice);
  const action = transfer ? t('transferLeave') : t('leave');

  return (
    <ConfirmDialog
      trigger={
        <button
          type="button"
          className="flex min-h-11 w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-kallo-text-muted transition-colors duration-200 hover:bg-kallo-hover hover:text-kallo-text"
        >
          <LogOut className="size-icon-inline" aria-hidden="true" />
          <span className="font-medium font-sans-display text-[13px] tracking-tight">
            {action}
          </span>
        </button>
      }
      title={transfer ? t('transferTitle') : t('leaveTitle')}
      description={transfer ? t('transferBody') : t('leaveDescription')}
      confirmLabel={transfer ? action : t('leaveConfirm')}
      confirmDisabled={transfer && !selected}
      onOpenChange={(open) => {
        if (!open) setChoice('');
      }}
      cancelLabel={t('cancel')}
      tone="destructive"
      pending={leave.isPending}
      onConfirm={(event) => {
        event.preventDefault();
        if (leave.isPending || (transfer && !selected)) return;
        leave.mutate(
          selected ? { groupId, newOwnerUserId: selected.userId } : { groupId },
          {
            onSuccess: () => {
              if (pathname === circleGroupHref(groupId)) router.push('/circle');
            },
            onError: (error) => {
              setChoice('');
              console.error('Could not leave group', error);
              toast.error(transfer ? t('transferError') : t('leaveError'));
            },
          }
        );
      }}
    >
      {transfer && (
        <label className="flex min-w-0 flex-col gap-2 font-medium text-kallo-text text-sm">
          {t('transferOwner')}
          <select
            value={selected?.userId ?? ''}
            disabled={leave.isPending}
            onChange={(event) => setChoice(event.target.value)}
            className="min-h-11 w-full min-w-0 truncate rounded-xl border border-kallo-border bg-transparent px-3 text-base"
          >
            <option disabled value="">
              {t('transferChoose')}
            </option>
            {candidates.map((member) => (
              <option key={member.userId} value={member.userId}>
                {member.displayName?.trim() && member.handle
                  ? `${member.displayName.trim()} (@${member.handle})`
                  : member.displayName?.trim() ||
                    member.handle ||
                    t('transferUnknown')}
              </option>
            ))}
          </select>
        </label>
      )}
    </ConfirmDialog>
  );
}
