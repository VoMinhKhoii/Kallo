'use client';

import Image from 'next/image';
import { useLocale, useTranslations } from 'next-intl';
import { APP_STORE_URL } from '@/lib/app-links/app-store';
import { cn } from '@/lib/core/ui/cn';
import type { AnalyticsEvents } from '@/lib/infra/telemetry/analytics/events';
import { track } from '@/lib/infra/telemetry/analytics/track';

export function AppStoreBadge({
  placement,
  className,
}: {
  placement: AnalyticsEvents['app_store_clicked']['placement'];
  className?: string;
}) {
  const t = useTranslations('landing.download');
  const locale = useLocale();

  return (
    <a
      href={APP_STORE_URL}
      onClick={() => track('app_store_clicked', { placement })}
      className="shrink-0 rounded-[10px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-kallo-text focus-visible:ring-offset-2"
    >
      <Image
        src={`/landing/app-store-${locale}.svg`}
        alt={t('appStore')}
        width={156}
        height={52}
        className={cn('w-auto', className)}
        unoptimized
      />
    </a>
  );
}
