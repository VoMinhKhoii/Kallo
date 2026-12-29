'use client';

import { useTranslations } from 'next-intl';
import { RetryAction } from '@/components/shared/surface-state/retry-action';
import { SystemSurfaceState } from '@/components/shared/surface-state/system-surface-state';

interface DashboardUnavailableProps {
  isRetrying: boolean;
  onRetry: () => void;
}

export function DashboardUnavailable({
  isRetrying,
  onRetry,
}: DashboardUnavailableProps) {
  const t = useTranslations('dashboard');

  return (
    <SystemSurfaceState
      action={
        <RetryAction
          isRetrying={isRetrying}
          label={t('retry')}
          onRetry={onRetry}
        />
      }
      className="min-h-[60vh] xl:flex-1"
      kind="error"
      subtitle={t('pageErrorBody')}
      title={t('pageErrorTitle')}
    />
  );
}
