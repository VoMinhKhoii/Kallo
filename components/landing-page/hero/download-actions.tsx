'use client';

import Image from 'next/image';
import { useLocale, useTranslations } from 'next-intl';
import { APP_STORE_URL } from '@/lib/app-links/app-store';
import { track } from '@/lib/infra/telemetry/analytics/track';
import { WaitlistPill } from './waitlist-pill';
import { WebSignUpLink } from './web-sign-up-link';

export function DownloadActions({
  placement,
}: {
  placement: 'hero' | 'close';
}) {
  const t = useTranslations('landing.download');
  const locale = useLocale();

  return (
    <div className="mx-auto flex max-w-xl flex-col gap-6">
      <div className="flex flex-wrap items-center justify-center gap-3 sm:gap-x-6">
        <a
          href={APP_STORE_URL}
          onClick={() => track('app_store_clicked', { placement })}
          className="rounded-[10px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-kallo-text focus-visible:ring-offset-2"
        >
          <Image
            src={`/landing/app-store-${locale}.svg`}
            alt={t('appStore')}
            width={156}
            height={52}
            className="h-11 w-auto sm:h-13"
            unoptimized
          />
        </a>
        <WebSignUpLink />
      </div>
      <WaitlistPill source={placement === 'hero' ? 'hero' : 'cta'} />
    </div>
  );
}
