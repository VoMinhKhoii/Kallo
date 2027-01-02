'use client';

import { X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { labelFor } from '@/components/groups/invite/profile-identity';
import { FriendRequestAction } from '@/components/groups/requests/friend-request-action';
import { ConfirmDialog } from '@/components/shared/confirm-dialog/confirm-dialog';
import { ProfileAvatar } from '@/components/shared/profile-avatar';
import { useMyProfile } from '@/hooks/profile/use-profile';
import { useRemoveGroupMember } from '@/hooks/social/circle/use-chat-groups';
import { useFriendRoster } from '@/hooks/social/circle/use-friend-roster';
import type { ChatGroupDetail } from '@/lib/actions/chat-groups/types';

/** Member rows with avatars; the owner additionally gets a confirm-gated
 * remove action on every row but their own (self-removal is "Leave group"). */
export function GroupMembersList({ group }: { group: ChatGroupDetail }) {
  const t = useTranslations('groups.info');
  const tFeed = useTranslations('groups.feed');
  const { data: me } = useMyProfile();
  const roster = useFriendRoster();
  const removeMember = useRemoveGroupMember(group.id);
  const isOwner = group.myRole === 'owner';

  return (
    <ul className="space-y-1">
      {group.members.map((member) => {
        const name = labelFor(member);
        const edge = roster.data?.find(
          (friend) => friend.profile.userId === member.userId
        );
        const canRequest =
          group.kind === 'group' &&
          me &&
          me.userId !== member.userId &&
          member.handle &&
          !member.blockedByMe &&
          !member.removedByMe &&
          roster.data &&
          !roster.refreshFailed;
        return (
          <li
            key={member.userId}
            className="group/member flex items-center gap-2.5 rounded-xl px-1.5 py-1.5"
          >
            <ProfileAvatar avatarUrl={member.avatarUrl} label={name} />
            <span className="min-w-0 flex-1 truncate font-sans-display text-[13.5px] text-kallo-text">
              {name}
            </span>
            {canRequest &&
              (edge ? (
                edge.status === 'pending' &&
                edge.direction && (
                  <FriendRequestAction
                    key={edge.friendshipId}
                    profile={member}
                    edge={edge}
                  />
                )
              ) : (
                <FriendRequestAction
                  key={group.id}
                  profile={member}
                  groupId={group.id}
                />
              ))}
            {member.role === 'owner' ? (
              <span className="shrink-0 font-sans-display text-[11px] text-kallo-text-muted">
                {t('owner')}
              </span>
            ) : (
              isOwner && (
                <ConfirmDialog
                  trigger={
                    <button
                      type="button"
                      aria-label={t('removeLabel', { name })}
                      className="flex size-6 shrink-0 items-center justify-center rounded-md text-kallo-text-muted opacity-0 transition-all hover:bg-kallo-danger/10 hover:text-kallo-danger focus-visible:opacity-100 group-hover/member:opacity-100 pointer-coarse:-mr-3.5 pointer-coarse:size-11 pointer-coarse:opacity-100"
                    >
                      <X className="size-icon-small" />
                    </button>
                  }
                  title={t('removeTitle', { name })}
                  description={t('removeDescription')}
                  confirmLabel={t('removeConfirm')}
                  cancelLabel={tFeed('cancel')}
                  tone="destructive"
                  pending={removeMember.isPending}
                  onConfirm={(event) => {
                    event.preventDefault();
                    removeMember.mutate(member.userId, {
                      onError: () => toast.error(t('removeError')),
                    });
                  }}
                />
              )
            )}
          </li>
        );
      })}
    </ul>
  );
}
