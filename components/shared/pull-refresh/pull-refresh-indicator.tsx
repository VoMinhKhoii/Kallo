'use client';

import { Loader2 } from 'lucide-react';
import { cn } from '@/lib/core/ui/cn';

interface PullRefreshIndicatorProps {
  pull: number;
  progress: number;
  isRefreshing: boolean;
}

export function PullRefreshIndicator({
  pull,
  progress,
  isRefreshing,
}: PullRefreshIndicatorProps) {
  const height = isRefreshing ? 48 : pull;

  return (
    <div
      aria-hidden="true"
      className={cn(
        'flex shrink-0 items-center justify-center overflow-hidden',
        pull === 0 && 'transition-[height] duration-200 ease-out'
      )}
      data-testid="pull-refresh-indicator"
      style={{ height }}
    >
      <Loader2
        className={cn(
          'size-5 text-kallo-text-muted',
          isRefreshing && 'animate-spin'
        )}
        style={
          isRefreshing
            ? undefined
            : { opacity: progress, transform: `rotate(${progress * 270}deg)` }
        }
      />
    </div>
  );
}
