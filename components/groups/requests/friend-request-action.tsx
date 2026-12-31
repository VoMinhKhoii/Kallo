'use client';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { toast } from 'sonner';
import { labelFor } from '@/components/groups/invite/profile-identity';
import { ConfirmDialog } from '@/components/shared/confirm-dialog/confirm-dialog';
import { Button } from '@/components/ui/button';
import { useFriendRequest } from '@/hooks/social/circle/use-friends';
import type { CircleMember } from '@/lib/actions/groups/types';
import type { FriendRequestBody } from '@/lib/api/contracts/social/friend-requests';
import { ApiError } from '@/lib/core/errors/client';

type Props =
  | { profile: CircleMember['profile']; groupId: string; edge?: never }
  | { profile: CircleMember['profile']; edge: CircleMember; groupId?: never };

export function FriendRequestAction({ profile, groupId, edge }: Props) {
  const t = useTranslations('groups.circle');
  const common = useTranslations('common');
  const [open, setOpen] = useState(false);
  const write = useFriendRequest();
  const targetUserId = profile.userId;
  const name =
    profile.displayName?.trim() && profile.handle
      ? `${labelFor(profile)} (@${profile.handle})`
      : labelFor(profile);
  const incoming = edge?.direction === 'incoming';
  const label = incoming
    ? t('requestRespond')
    : edge
      ? t('requestSent')
      : t('requestAdd');
  const perform = (input: FriendRequestBody) => {
    if (write.isPending) return;
    setOpen(false);
    write.mutate(input, {
      onSuccess: ({ status }) =>
        toast.success(
          status === 'accepted'
            ? t('requestFriends')
            : status === 'pending'
              ? t('requestSent')
              : input.action === 'cancel'
                ? t('requestCancelled')
                : t('requestDeclined')
        ),
      onError: (error) => {
        console.error('Could not update friend request', error);
        const key =
          error instanceof ApiError && error.code === 'CIRCLE_LIMIT_REACHED'
            ? 'requestFull'
            : error instanceof ApiError && error.status === 402
              ? 'requestMyLimit'
              : error instanceof ApiError && error.status === 429
                ? 'requestWait'
                : 'requestError';
        toast.error(t(key));
      },
    });
  };
  return (
    <ConfirmDialog
      open={open}
      onOpenChange={setOpen}
      trigger={
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="shrink-0 rounded-xl font-sans-display"
          disabled={write.isPending}
          aria-label={`${label} · ${name}`}
        >
          {label}
        </Button>
      }
      title={
        incoming
          ? t('requestIncoming', { name })
          : edge
            ? t('requestOutgoing', { name })
            : t('requestSendTitle', { name })
      }
      description={
        incoming
          ? t('requestAcceptBody')
          : edge
            ? t('requestCancelBody')
            : t('requestSendBody')
      }
      confirmLabel={
        incoming
          ? t('requestAccept')
          : edge
            ? t('requestUndo')
            : t('requestSend')
      }
      cancelLabel={common('cancel')}
      pending={write.isPending}
      onConfirm={() => {
        if (edge)
          perform({
            action: incoming ? 'accept' : 'cancel',
            friendshipId: edge.friendshipId,
            targetUserId,
          });
        else perform({ action: 'send', groupId, targetUserId });
      }}
    >
      {incoming && edge && (
        <Button
          type="button"
          className="justify-self-center rounded-xl"
          variant="ghost"
          disabled={write.isPending}
          onClick={() =>
            perform({
              action: 'decline',
              friendshipId: edge.friendshipId,
              targetUserId,
            })
          }
        >
          {t('requestDecline')}
        </Button>
      )}
    </ConfirmDialog>
  );
}
