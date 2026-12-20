'use client';

import { ArrowRight } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useAuthDialog } from '@/components/auth/auth-provider';
import { isPlainClick } from '@/lib/core/ui/plain-click';

/**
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
      className="group inline-flex h-11 items-center justify-center gap-1 whitespace-nowrap rounded-[10px] border-[1.5px] border-kallo-text px-3 font-sans-display font-semibold text-kallo-text text-sm [text-shadow:0_0_5px_var(--kallo-surface)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-kallo-text focus-visible:ring-offset-2 sm:h-13 sm:gap-1.5 sm:px-5 sm:text-base"
    >
      {t('useWeb')}
      <ArrowRight
        aria-hidden="true"
        className="size-4 transition-transform group-hover:translate-x-1"
      />
    </a>
  );
}
