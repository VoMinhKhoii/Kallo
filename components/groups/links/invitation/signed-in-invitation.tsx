'use client';

import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { toast } from 'sonner';
import { usePremiumGuard } from '@/components/billing/premium-guard-provider';
import { ConfirmDialog } from '@/components/shared/confirm-dialog/confirm-dialog';
import { Button } from '@/components/ui/button';
import { useAcceptInvitation } from '@/hooks/social/circle/use-invites';
import { Link } from '@/i18n/navigation';
import { openAppUrl } from '@/lib/app-links/open-app';
import { ApiError } from '@/lib/core/errors/client';
import {
  Actions,
  type InvitationCardProps,
  InvitationWords,
  PRIMARY,
  QUIET,
  UnavailableInvitation,
} from './invitation-parts';

export function SignedInInvitation({
  inviteRef,
  initial,
  device,
  returnUrl,
}: InvitationCardProps) {
  const t = useTranslations('groups.invitation');
  const { openPaywall } = usePremiumGuard();
  const accept = useAcceptInvitation(inviteRef);
  const [refused, setRefused] = useState<'full' | 'gone' | null>(null);
  const [limited, setLimited] = useState(false);
  const invitation = accept.data ?? initial;

  if (refused === 'gone') return <UnavailableInvitation signedIn />;

  const open = invitation.status === 'open' && !refused;
  const appUrl = openAppUrl(device, invitation.kind, inviteRef, returnUrl);

  function submit() {
    accept.mutate(undefined, {
      onError: (error) => {
        const status = error instanceof ApiError ? error.status : 0;
        if (status === 402) return setLimited(true);
        if (status === 404) return setRefused('gone');
        if (status === 409) return setRefused('full');
        console.error('Could not accept invitation', error);
        toast.error(t('writeError'), { id: 'invitation' });
      },
    });
  }

  return (
    <>
      <InvitationWords invitation={invitation} full={refused === 'full'} />
      <Actions>
        {open ? (
          <Button
            className={PRIMARY}
            disabled={accept.isPending}
            onClick={submit}
          >
            {t(invitation.kind === 'group' ? 'join' : 'accept')}
          </Button>
        ) : (
          <Button asChild className={PRIMARY}>
            {invitation.kind === 'group' && invitation.groupId ? (
              <Link href={`/circle/g/${invitation.groupId}`}>
                {t('openGroup')}
              </Link>
            ) : (
              <Link href="/circle">{t('openCircle')}</Link>
            )}
          </Button>
        )}
        {appUrl && (
          <a href={appUrl} className={QUIET}>
            {t('openApp')}
          </a>
        )}
      </Actions>
      <ConfirmDialog
        open={limited}
        onOpenChange={setLimited}
        title={t(invitation.kind === 'group' ? 'limitGroup' : 'limitFriend')}
        description={
          invitation.kind === 'group'
            ? t('limitGroupNote', { name: invitation.name })
            : t('limitFriendNote', { name: invitation.from })
        }
        confirmLabel={t('viewPlans')}
        cancelLabel={t('notNow')}
        onConfirm={openPaywall}
      />
    </>
  );
}
