'use client';

import { useQueryClient } from '@tanstack/react-query';
import { Loader2 } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useState } from 'react';
import { toast } from 'sonner';
import {
  InviteConfirmDialog,
  type InviteConfirmKind,
} from '@/components/shared/invite-confirm/invite-confirm-dialog';
import { useInviteOutcome } from '@/hooks/notifications/use-invite-outcome';
import { useMarkNotificationRead } from '@/hooks/notifications/use-notification-state';
import { useInviteResponse } from '@/hooks/social/sharing/use-invite-response';
import { formatElapsed } from '@/lib/core/date/format-elapsed';
import { cn } from '@/lib/core/ui/cn';
import type { NotificationItem } from '@/lib/domain/notifications/contracts';
import { notificationKeys } from '@/lib/domain/notifications/query-keys';
import {
  actorLabel,
  inviteMode,
  invitePortionPercent,
} from './notification-copy';
import { NotificationAvatars, NotificationMessage } from './notification-parts';

/** The invite's terminal state, as a quiet chip. Only "accepted" names an act:
 *  everything else — dismissed here, dismissed elsewhere, auto-dismissed
 *  because the sender split the same meal with someone else, or gone entirely
 *  (`null` invite / missing object id) — collapses to one neutral "no longer
 *  available" chip. The client cannot tell a self-dismiss from an automatic
 *  one, so it must not imply the reader acted. */
function statusKey(status: string | undefined): string {
  if (status === 'accepted') return 'invite.status.accepted';
  return 'invite.status.unavailable';
}

/**
 * The one actionable row in the feed: a `share.invite` whose live
 * `meal_share_invites.status` is still pending gets Accept / Dismiss inline.
 * The notification never owns that state — acting from Circle, another device,
 * or here all land on the same guarded mutation, so a resolved invite collapses
 * to a status chip wherever it is rendered.
 */
export function ShareInviteRow({
  item,
  isNew,
}: {
  item: NotificationItem;
  isNew: boolean;
}) {
  const t = useTranslations('activity');
  const locale = useLocale();
  const queryClient = useQueryClient();
  const invites = useTranslations('groups.invites');
  const markRead = useMarkNotificationRead();

  const inviteId = item.objectId;
  const outcome = useInviteOutcome(inviteId, item.createdAt);
  const liveStatus = item.invite?.status;
  const status =
    liveStatus === 'pending' ? (outcome ?? liveStatus) : liveStatus;
  const pending = status === 'pending' && inviteId !== null;
  const mode = inviteMode(item);
  const percent = invitePortionPercent(item);
  const [confirming, setConfirming] = useState<InviteConfirmKind | null>(null);
  const senderLabel = actorLabel(item, t('someone'));

  // The shared invite hooks refresh the circle surfaces; the activity feed and
  // its badge are ours to refresh on top of them.
  //
  // Acting on the offer also READS this row, so the card dims immediately.
  // The durable close is server-side: accept/dismiss close the aggregate in
  // the same transaction as the status transition (closeAggregates),
  // which is what covers resolutions this card never sees — Circle, another
  // device, a split's auto-dismiss. This markRead is the optimistic half and a
  // harmless second close (the server predicate is `read_at IS NULL`).
  // Fire-and-forget — the mutation dims optimistically and rolls itself back;
  // the feed refresh rides on its settle so the refetch cannot outrun the
  // write and paint the row unread again.
  const settleActivity = () => {
    markRead.mutate([item.id], {
      onSettled: () =>
        queryClient.invalidateQueries({ queryKey: notificationKeys.all }),
    });
  };

  const { pending: action, confirm } = useInviteResponse(inviteId, {
    onAccepted: settleActivity,
    onDismissed: settleActivity,
    onGone: () => {
      toast(invites('gone'));
      void queryClient.invalidateQueries({ queryKey: notificationKeys.all });
    },
    onError: () => toast.error(t('invite.error')),
  });
  const busy = action !== null;

  return (
    <div
      className={cn(
        'flex items-start gap-3 border-kallo-border border-b px-4 py-3.5 last:border-b-0',
        isNew && 'bg-kallo-hover/30'
      )}
    >
      <NotificationAvatars item={item} fallbackLabel={t('someone')} />
      <div className="min-w-0 flex-1">
        <p className="font-sans-display text-body text-kallo-text leading-[1.45]">
          <NotificationMessage item={item} fallbackLabel={t('someone')} />
        </p>
        <div className="flex flex-wrap items-center gap-x-2 font-sans-display text-detail text-kallo-text-muted">
          <span>{formatElapsed(item.createdAt, locale)}</span>
          {mode && (
            <span>
              {mode === 'split' ? t('invite.modeSplit') : t('invite.modeCopy')}
            </span>
          )}
          {/* What accepting actually gets you. Without it the reader has to
              accept blind to find out what their share is. */}
          {percent !== null && (
            <span className="text-kallo-text">{percent}%</span>
          )}
        </div>

        {pending ? (
          <div className="mt-2.5 flex items-center gap-2">
            {/* One live action, at the highest contrast the cream canvas
                allows — the role white-on-dark plays in a dark feed. The
                dismiss is a text action beside it, not a second button. */}
            <button
              type="button"
              onClick={() => setConfirming('accept')}
              disabled={busy}
              aria-busy={action === 'accept'}
              className="inline-flex items-center gap-1.5 rounded-full bg-kallo-text px-4 py-1.5 font-sans-display text-xs desk:text-sm leading-normal text-kallo-surface transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-55"
            >
              {action === 'accept' && (
                <Loader2 className="size-icon-small animate-spin" />
              )}
              {t('invite.accept')}
            </button>
            <button
              type="button"
              onClick={() => setConfirming('dismiss')}
              disabled={busy}
              aria-busy={action === 'dismiss'}
              className="inline-flex items-center gap-1.5 px-2 py-1.5 font-sans-display text-xs desk:text-sm leading-normal text-kallo-text-muted transition-colors hover:text-kallo-text disabled:cursor-not-allowed disabled:opacity-55"
            >
              {action === 'dismiss' && (
                <Loader2 className="size-icon-small animate-spin" />
              )}
              {t('invite.dismiss')}
            </button>
          </div>
        ) : (
          <span className="mt-2 inline-flex rounded-full bg-kallo-hover px-2.5 py-0.5 font-medium font-sans-display text-label text-kallo-text-muted">
            {t(statusKey(status))}
          </span>
        )}
      </div>
      {pending && (
        <InviteConfirmDialog
          kind={confirming}
          senderLabel={senderLabel}
          onOpenChange={(open) => {
            if (!open) setConfirming(null);
          }}
          onConfirm={confirm}
        />
      )}
    </div>
  );
}
