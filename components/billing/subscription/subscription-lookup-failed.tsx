'use client';

import { Loader2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { SECONDARY_BUTTON } from '@/components/settings/chrome/controls';
import { cn } from '@/lib/core/ui/cn';

interface SubscriptionLookupFailedProps {
  message: string;
  isRetrying: boolean;
  onRetry: () => void;
}

export function SubscriptionLookupFailed({
  message,
  isRetrying,
  onRetry,
}: SubscriptionLookupFailedProps) {
  const common = useTranslations('common');

  return (
    <div
      role="status"
      aria-live="polite"
      className="flex min-h-[calc(100%-5rem)] flex-col items-center justify-center gap-3 py-8 text-center"
    >
      <p className="text-[14px] text-kallo-text-muted">{message}</p>
      <button
        type="button"
        aria-busy={isRetrying}
        disabled={isRetrying}
        onClick={onRetry}
        className={cn(SECONDARY_BUTTON, 'relative justify-center')}
      >
        <span className={cn(isRetrying && 'invisible')}>{common('retry')}</span>
        {isRetrying ? (
          <Loader2
            aria-hidden="true"
            className="absolute size-icon-inline animate-spin text-kallo-text-muted"
          />
        ) : null}
      </button>
    </div>
  );
}
