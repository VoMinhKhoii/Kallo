'use client';

import { useTranslations } from 'next-intl';
import { RetryAction } from '@/components/shared/surface-state/retry-action';
import { SurfaceState } from '@/components/shared/surface-state/surface-state';
import { NUTRITION_CAST } from '@/lib/brand/illustrations/casts/nutrition';

interface InlineErrorProps {
  isRetrying: boolean;
  message: string;
  onRetry: () => void;
  retryLabel: string;
}

export function InlineError({
  isRetrying,
  message,
  onRetry,
  retryLabel,
}: InlineErrorProps) {
  const t = useTranslations('nutrition');

  return (
    <SurfaceState
      action={
        <RetryAction
          isRetrying={isRetrying}
          label={retryLabel}
          onRetry={onRetry}
        />
      }
      cast={NUTRITION_CAST}
      kind="error"
      subtitle={message}
      title={t('errors.overviewTitle')}
    />
  );
}
