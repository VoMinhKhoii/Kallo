'use client';

import { ArrowRight } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useAuthDialog } from '@/components/auth/auth-provider';
import { isPlainClick } from '@/lib/core/ui/plain-click';
import { TEXT_ACTION } from './store-actions';

/**
 * The web app, under the store button: plain text, so the store stays the
 * one button.
 *
 * A real link, so a tap before the page's scripts have arrived still lands on
 * sign-up (`?auth=sign-up` opens the dialog). Once hydrated it opens in place.
 */
export function WebSignUpLink() {
  const t = useTranslations('landing.hero');
  const locale = useLocale();
  const { openDialog } = useAuthDialog();

  return (
    <a
      href={`/${locale}?auth=sign-up`}
      onClick={(event) => {
        if (!isPlainClick(event)) return;
        event.preventDefault();
        openDialog('sign-up');
      }}
      className={TEXT_ACTION}
    >
      <span className="underline-offset-4 group-hover:underline">
        {t('useWeb')}
      </span>
      <ArrowRight
        aria-hidden="true"
        className="size-4 transition-transform group-hover:translate-x-1"
      />
    </a>
  );
}
