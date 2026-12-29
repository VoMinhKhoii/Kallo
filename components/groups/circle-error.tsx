'use client';

import { useTranslations } from 'next-intl';
import { RetryAction } from '@/components/shared/surface-state/retry-action';
import { SurfaceState } from '@/components/shared/surface-state/surface-state';
import { CIRCLE_CAST } from '@/lib/brand/illustrations/casts/circle';

/**
 * Retryable error state for the Circle read surfaces (wall + circle list). A
 * failed fetch must not masquerade as an empty state — a user with a circle
 * should see "try again", not "your circle is quiet". `compact` is for the
 * panels and sheets where the full-size state would overwhelm the layout.
 */
export function CircleError({
  onRetry,
  isRetrying,
  compact = false,
  title,
}: {
  onRetry: () => void;
  isRetrying: boolean;
  compact?: boolean;
  title?: string;
}) {
  const t = useTranslations('groups.error');

  return (
    <SurfaceState
      action={
        <RetryAction
          isRetrying={isRetrying}
          label={t('retry')}
          onRetry={onRetry}
        />
      }
      cast={CIRCLE_CAST}
      compact={compact}
      kind="error"
      subtitle={t('body')}
      title={title ?? t('title')}
    />
  );
}
