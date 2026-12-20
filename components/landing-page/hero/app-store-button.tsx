'use client';

import { ArrowRight } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { APP_STORE_URL } from '@/lib/app-links/app-store';
import { track } from '@/lib/infra/telemetry/analytics/track';
import { STORE_BUTTON } from './store-actions';

export function AppStoreButton({ placement }: { placement: 'hero' | 'close' }) {
  const t = useTranslations('landing.download');

  return (
    <a
      href={APP_STORE_URL}
      onClick={() => track('app_store_clicked', { placement })}
      className={STORE_BUTTON}
    >
      <span className="whitespace-nowrap">{t('appStore')}</span>
      <ArrowRight
        aria-hidden="true"
        className="size-icon-inline shrink-0 transition-transform group-hover:translate-x-0.5"
      />
    </a>
  );
}
