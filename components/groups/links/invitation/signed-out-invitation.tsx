'use client';

import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { useAuthDialog } from '@/components/auth/auth-provider';
import { Button } from '@/components/ui/button';
import { APP_STORE_URL } from '@/lib/app-links/app-store';
import { openAppUrl } from '@/lib/app-links/open-app';
import {
  Actions,
  type InvitationCardProps,
  InvitationWords,
  PRIMARY,
  QUIET,
} from './invitation-parts';

const OPEN_ATTEMPT_MS = 1500;

export function SignedOutInvitation({
  inviteRef,
  initial,
  device,
  returnUrl,
}: InvitationCardProps) {
  const t = useTranslations('groups.invitation');
  const { openDialog } = useAuthDialog();
  const [needsApp, setNeedsApp] = useState(false);
  const appUrl = openAppUrl(device, initial.kind, inviteRef, returnUrl);
  const signIn = () => openDialog('sign-up');
  const openApp = (
    <a
      href={appUrl ?? undefined}
      className={needsApp ? QUIET : undefined}
      onClick={() => setTimeout(() => setNeedsApp(true), OPEN_ATTEMPT_MS)}
    >
      {t('openApp')}
    </a>
  );

  return (
    <>
      <InvitationWords invitation={initial} />
      <p
        aria-live="polite"
        className="mt-6 text-balance text-kallo-text-muted text-sm"
      >
        {t(needsApp ? 'afterInstall' : 'about')}
      </p>
      {initial.status === 'open' && (
        <Actions>
          {device === 'iphone' && appUrl ? (
            <>
              <Button asChild className={PRIMARY}>
                {needsApp ? (
                  <a href={APP_STORE_URL}>{t('appStore')}</a>
                ) : (
                  openApp
                )}
              </Button>
              {needsApp ? (
                openApp
              ) : (
                <button
                  type="button"
                  className={QUIET}
                  onClick={() => setNeedsApp(true)}
                >
                  {t('getApp')}
                </button>
              )}
              <button type="button" className={QUIET} onClick={signIn}>
                {t('web')}
              </button>
            </>
          ) : (
            <>
              <Button className={PRIMARY} onClick={signIn}>
                {t(initial.kind === 'group' ? 'signInGroup' : 'signInFriend')}
              </Button>
              {appUrl && (
                <a href={appUrl} className={QUIET}>
                  {t('openApp')}
                </a>
              )}
            </>
          )}
        </Actions>
      )}
    </>
  );
}
