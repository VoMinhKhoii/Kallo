'use client';

import { useTranslations } from 'next-intl';
import { CircleError } from '@/components/groups/circle-error';

const PLACEHOLDER_ROWS = 3;

export function RosterStatus({
  failed,
  retrying,
  onRetry,
}: {
  failed: boolean;
  retrying: boolean;
  onRetry: () => void;
}) {
  const t = useTranslations('groups');

  if (failed) {
    return (
      <div className="flex min-h-56 flex-1 flex-col items-center justify-center">
        <CircleError
          compact
          isRetrying={retrying}
          onRetry={onRetry}
          title={t('friendsLoadError')}
        />
      </div>
    );
  }

  return (
    <div
      role="status"
      aria-busy="true"
      aria-label={t('wall.loading')}
      className="min-h-56"
    >
      {Array.from({ length: PLACEHOLDER_ROWS }, (_, index) => (
        <div key={index} className="flex items-center gap-3 py-2.5">
          <div className="size-9 shrink-0 rounded-full bg-kallo-track motion-safe:animate-pulse" />
          <div className="h-3 w-2/5 rounded bg-kallo-track motion-safe:animate-pulse" />
        </div>
      ))}
    </div>
  );
}
