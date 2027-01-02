'use client';

import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { Link } from '@/i18n/navigation';
import type { Invitation } from '@/lib/api/contracts/social/invites';
import type { Device } from '@/lib/app-links/open-app';
import { InvitationTitle } from './invitation-frame';

export const PRIMARY =
  'h-12 w-full rounded-xl bg-kallo-btn text-base text-kallo-btn-ink hover:bg-kallo-btn/90';
export const QUIET =
  'inline-flex min-h-11 items-center text-kallo-text-muted text-sm underline-offset-4 hover:text-kallo-text hover:underline';

export interface InvitationCardProps {
  inviteRef: string;
  initial: Invitation;
  device: Device;
  returnUrl: string;
}

export function InvitationWords({
  invitation,
  full = false,
}: {
  invitation: Invitation;
  full?: boolean;
}) {
  const t = useTranslations('groups.invitation');
  const { from, status } = invitation;
  if (invitation.kind === 'group') {
    const { name } = invitation;
    if (full || status === 'full')
      return <InvitationTitle name={name} below={t('groupFull')} />;
    return (
      <InvitationTitle
        above={
          status === 'joined' ? t('groupJoined') : t('groupOpen', { from })
        }
        name={name}
      />
    );
  }
  if (status === 'own') return <InvitationTitle name={t('friendOwn')} />;
  if (status === 'joined')
    return <InvitationTitle above={t('friendJoined')} name={from} />;
  return (
    <InvitationTitle
      name={from}
      below={t(full ? 'friendFull' : 'friendOpen')}
    />
  );
}

export function Actions({ children }: { children: ReactNode }) {
  return (
    <div className="mt-8 flex w-full flex-col items-center gap-1">
      {children}
    </div>
  );
}

export function UnavailableInvitation({ signedIn }: { signedIn: boolean }) {
  const t = useTranslations('groups.invitation');
  return (
    <>
      <InvitationTitle name={t('unavailable')} below={t('unavailableNote')} />
      {signedIn && (
        <Actions>
          <Button asChild className={PRIMARY}>
            <Link href="/circle">{t('openCircle')}</Link>
          </Button>
        </Actions>
      )}
    </>
  );
}
