'use client';

import { ArrowRight } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { useIsAndroid } from '@/hooks/landing/use-is-android';
import { APP_STORE_URL } from '@/lib/app-links/app-store';
import { track } from '@/lib/infra/telemetry/analytics/track';
import { AppStoreButton } from './app-store-button';
import { STORE_BUTTON, TEXT_ACTION } from './store-actions';
import { WaitlistPill } from './waitlist-pill';
import { WebSignUpLink } from './web-sign-up-link';

const WAITLIST_ID = 'hero-android-waitlist';

export function HeroActions() {
  const t = useTranslations('landing.download');
  const android = useIsAndroid();
  const [waitlistOpen, setWaitlistOpen] = useState(false);

  const toggle = {
    type: 'button',
    'aria-expanded': waitlistOpen,
    'aria-controls': WAITLIST_ID,
    onClick: () => setWaitlistOpen((open) => !open),
  } as const;

  return (
    <div className="flex w-full flex-col items-center gap-3">
      {android ? (
        <button {...toggle} className={STORE_BUTTON}>
          <span className="whitespace-nowrap">{t('androidPrimary')}</span>
        </button>
      ) : (
        <AppStoreButton placement="hero" />
      )}
      <div className="flex flex-col items-center sm:flex-row sm:gap-2">
        <WebSignUpLink />
        {android ? (
          <a
            href={APP_STORE_URL}
            onClick={() => track('app_store_clicked', { placement: 'hero' })}
            className={TEXT_ACTION}
          >
            <span className="underline-offset-4 group-hover:underline">
              {t('iphoneLink')}
            </span>
            <ArrowRight aria-hidden="true" className="size-4" />
          </a>
        ) : (
          <button {...toggle} className={TEXT_ACTION}>
            <span className="underline-offset-4 group-hover:underline">
              {t('androidToggle')}
            </span>
          </button>
        )}
      </div>
      <div id={WAITLIST_ID} className="w-full empty:hidden">
        {waitlistOpen && <WaitlistPill source="hero" autoFocus />}
      </div>
    </div>
  );
}
