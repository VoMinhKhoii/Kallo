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
} from '@/hooks/social/circle/use-friends';
import type { CircleMember } from '@/lib/actions/groups/types';
import { labelFor } from './profile-identity';

interface FriendActionsProps {
  profile: CircleMember['profile'];
}

export function FriendActions({ profile }: FriendActionsProps) {
  const t = useTranslations('groups.circle');
  const wall = useTranslations('groups.wall');
  const common = useTranslations('common');
  const name = labelFor(profile);
  const menuTrigger = useRef<HTMLButtonElement>(null);
  const [action, setAction] = useState<'block' | 'remove' | null>(null);
  const block = useBlockFriend();
  const remove = useRemoveFriend();
  const blocking = action === 'block';
  const [pending, setPending] = useState(false);
  const confirm = () => {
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
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            ref={menuTrigger}
            type="button"
            variant="ghost"
            size="icon"
            className="size-11 rounded-full text-kallo-text-muted hover:bg-kallo-hover"
            disabled={block.isSuccess || remove.isSuccess}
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
          <DropdownMenuItem onSelect={() => setAction('block')}>
            {wall('block')}
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => setAction('remove')}>
            {t('remove')}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <ConfirmDialog
        returnFocusRef={menuTrigger}
        open={action !== null}
        onOpenChange={(open) => {
          if (!open && !pending) setAction(null);
        }}
        title={
          blocking ? t('blockTitle', { name }) : t('removeTitle', { name })
        }
        description={blocking ? t('blockBody') : t('removeBody')}
        confirmLabel={blocking ? wall('block') : t('remove')}
        cancelLabel={common('cancel')}
        tone="destructive"
        pending={pending}
        onConfirm={(event) => {
          event.preventDefault();
          confirm();
        }}
      />
    </>
  );
}
