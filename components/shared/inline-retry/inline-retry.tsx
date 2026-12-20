'use client';

import { Loader2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { cn } from '@/lib/core/ui/cn';

interface InlineRetryProps {
  message: string;
  onRetry: () => void;
  isRetrying: boolean;
  layout?: 'stacked' | 'adjacent';
  actionLabel?: string;
  role?: 'status' | 'alert';
  className?: string;
}

export function InlineRetry({
  message,
  onRetry,
  isRetrying,
  layout = 'stacked',
  actionLabel,
  role = 'status',
  className,
}: InlineRetryProps) {
  const common = useTranslations('common');
  const adjacent = layout === 'adjacent';

  return (
    <span
      role={role}
      aria-live={role === 'alert' ? 'assertive' : 'polite'}
      className={cn(
        adjacent
          ? 'block py-3 text-[13px] leading-5'
          : 'flex flex-col items-center text-center text-sm',
        className
      )}
    >
      <span className={cn('text-kallo-error', adjacent && 'me-2')}>
        {message}
      </span>
      <button
        type="button"
        aria-busy={isRetrying}
        disabled={isRetrying}
        onClick={(event) => {
          event.stopPropagation();
          onRetry();
        }}
        className={cn(
          'inline-grid cursor-pointer place-items-center rounded-md text-kallo-text outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:cursor-default disabled:no-underline',
          adjacent
            ? 'relative min-w-11 whitespace-nowrap font-semibold underline decoration-1 underline-offset-[3px] after:absolute after:-inset-x-1 after:-inset-y-3 after:content-[""]'
            : 'mt-1 min-h-11 px-3 font-medium underline-offset-4 hover:underline'
        )}
      >
        <span
          className={cn('col-start-1 row-start-1', isRetrying && 'opacity-0')}
        >
          {actionLabel ?? common('retry')}
        </span>
        {isRetrying && (
          <Loader2
            aria-hidden
            data-testid="inline-retry-spinner"
            className="col-start-1 row-start-1 size-icon-inline animate-spin text-kallo-text-muted"
          />
        )}
      </button>
    </span>
  );
}
