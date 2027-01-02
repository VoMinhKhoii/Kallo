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
  const [tried, setTried] = useState(false);
  const appUrl = openAppUrl(device, initial.kind, inviteRef, returnUrl);
  const signIn = () => openDialog('sign-up');

  return (
    <>
      <InvitationWords invitation={initial} />
      <p className="mt-6 text-balance text-kallo-text-muted text-sm">
        {t('about')}
      </p>
      {initial.status === 'open' && (
        <Actions>
          {device === 'iphone' && appUrl ? (
            <>
              <Button asChild className={PRIMARY}>
                {tried ? (
                  <a href={APP_STORE_URL}>{t('appStore')}</a>
                ) : (
                  <a
                    href={appUrl}
                    onClick={() =>
                      setTimeout(() => setTried(true), OPEN_ATTEMPT_MS)
                    }
                  >
                    {t('openApp')}
                  </a>
                )}
              </Button>
              {!tried && (
                <a href={APP_STORE_URL} className={QUIET}>
                  {t('getApp')}
                </a>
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
