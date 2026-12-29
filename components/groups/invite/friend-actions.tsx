'use client';

import { Ellipsis } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useRef, useState } from 'react';
import { toast } from 'sonner';
import { ConfirmDialog } from '@/components/shared/confirm-dialog/confirm-dialog';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  useBlockFriend,
  useRemoveFriend,
  useReportFriend,
} from '@/hooks/social/circle/use-friends';
import type { CircleMember } from '@/lib/actions/groups/types';
import {
  REPORT_REASONS,
  type ReportReason,
} from '@/lib/api/contracts/social/moderation';
import { labelFor } from './profile-identity';

interface FriendActionsProps {
  profile: CircleMember['profile'];
}

type FriendAction = 'report' | 'reported' | 'block' | 'remove';

export function FriendActions({ profile }: FriendActionsProps) {
  const t = useTranslations('groups.circle');
  const moderation = useTranslations('groups.moderation');
  const wall = useTranslations('groups.wall');
  const common = useTranslations('common');
  const name = labelFor(profile);
  const menuTrigger = useRef<HTMLButtonElement>(null);
  const [action, setAction] = useState<FriendAction | null>(null);
  const [reason, setReason] = useState<ReportReason | null>(null);
  const report = useReportFriend();
  const block = useBlockFriend();
  const remove = useRemoveFriend();
  const [pending, setPending] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const gone = block.isSuccess || remove.isSuccess;
  const reporting = action === 'report';
  const reported = action === 'reported';
  const blocking = action === 'block' || reported;
  const prompt = () => {
    if (reporting)
      return {
        title: moderation('reportTitle', { name }),
        description: moderation('reasonTitle'),
        confirmLabel: moderation('send'),
      };
    if (reported)
      return {
        title: moderation('reportSentTitle'),
        description: moderation('reportSentBlockBody', { name }),
        confirmLabel: moderation('blockName', { name }),
      };
    return {
      title: blocking ? t('blockTitle', { name }) : t('removeTitle', { name }),
      description: blocking ? t('blockBody') : t('removeBody'),
      confirmLabel: blocking ? wall('block') : t('remove'),
    };
  };
  const confirm = () => {
    if (!action || pending) return;
    if (reporting) {
      if (!reason) return;
      setPending(true);
      report.mutate(
        { targetId: profile.userId, reason },
        {
          onSuccess: () => setAction('reported'),
          onError: () => toast.error(moderation('reportError')),
          onSettled: () => setPending(false),
        }
      );
      return;
    }
    setPending(true);
    const mutation = blocking ? block : remove;
    mutation.mutate(profile.userId, {
      onSettled: () => setPending(false),
      onSuccess: () => {
        setAction(null);
        toast.success(blocking ? wall('blocked') : t('removed', { name }));
      },
      onError: () =>
        toast.error(blocking ? wall('actionError') : t('removeError')),
    });
  };
  return (
    <>
      <DropdownMenu
        open={menuOpen && !gone}
        onOpenChange={(open) => setMenuOpen(open && !gone)}
      >
        <DropdownMenuTrigger asChild>
          <Button
            ref={menuTrigger}
            type="button"
            variant="ghost"
            size="icon"
            className="size-11 rounded-full text-kallo-text-muted hover:bg-kallo-hover aria-disabled:cursor-not-allowed aria-disabled:opacity-40 aria-disabled:hover:bg-transparent"
            aria-disabled={gone}
            aria-label={t('more', { name })}
          >
            <Ellipsis className="size-icon-action" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent
          align="end"
          onCloseAutoFocus={(event) => {
            if (action) event.preventDefault();
          }}
        >
          <DropdownMenuItem
            onSelect={() => {
              setReason(null);
              setAction('report');
            }}
          >
            {moderation('report')}
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => setAction('block')}>
            {wall('block')}
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => setAction('remove')}>
            {t('remove')}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <ConfirmDialog
        key={reported ? 'reported' : 'confirm'}
        {...prompt()}
        returnFocusRef={menuTrigger}
        open={action !== null}
        onOpenChange={(open) => {
          if (!open && !pending) setAction(null);
        }}
        cancelLabel={reported ? moderation('done') : common('cancel')}
        tone={reporting ? 'default' : 'destructive'}
        confirmDisabled={reporting && !reason}
        pending={pending}
        onConfirm={(event) => {
          event.preventDefault();
          confirm();
        }}
      >
        {reporting && (
          <fieldset
            className="min-h-11 min-w-0 overflow-y-auto overscroll-contain"
            disabled={pending}
            aria-label={moderation('reasonTitle')}
          >
            {REPORT_REASONS.map((value) => (
              <label
                key={value}
                className="flex min-h-11 cursor-pointer items-center gap-3 px-1 font-sans-display text-sm"
              >
                <input
                  type="radio"
                  name="report-reason"
                  value={value}
                  checked={reason === value}
                  onChange={() => setReason(value)}
                  className="size-5 shrink-0 accent-kallo-text"
                />
                {moderation(`reasons.${value}`)}
              </label>
            ))}
          </fieldset>
        )}
      </ConfirmDialog>
    </>
  );
}
