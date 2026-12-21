'use client';

import { ArrowRight } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useAuthDialog } from '@/components/auth/auth-provider';
import { cn } from '@/lib/core/ui/cn';
import { isPlainClick } from '@/lib/core/ui/plain-click';

/**
 * A real link, so a tap before the page's scripts have arrived still lands on
 * sign-up (`?auth=sign-up` opens the dialog). Once hydrated it opens in place.
 */
export function WebSignUpLink({ className }: { className?: string }) {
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
      className={cn(
        'group inline-flex min-h-11 items-center justify-center gap-1.5 whitespace-nowrap rounded-md px-2 font-sans-display font-semibold text-base text-kallo-text decoration-1 underline-offset-4 [text-shadow:0_0_5px_var(--kallo-surface)] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-kallo-text sm:min-h-13',
        className
      )}
    >
      {t('useWeb')}
      <ArrowRight
        aria-hidden="true"
        className="size-4 transition-transform group-hover:translate-x-1"
      />
    </a>
  );
}
