import type { ReactNode } from 'react';
import { cn } from '@/lib/core/ui/cn';

export const PROGRESS_GRID =
  'grid gap-3 @[650px]:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] @[960px]:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] @[1120px]:grid-cols-[minmax(0,1fr)_30rem]';
export const PROGRESS_SECTION = '@container flex min-w-0 flex-col gap-1.5';

export function ProgressFrame({
  children,
  days = false,
}: {
  children?: ReactNode;
  days?: boolean;
}) {
  return (
    <div
      className={cn(
        'flex min-w-0 flex-col justify-center rounded-2xl border border-kallo-border/60 bg-card p-4 shadow-kallo-text/[0.03] shadow-sm transition-[border-color,box-shadow] duration-200 hover:border-kallo-accent/50 hover:shadow-kallo-text/[0.06] hover:shadow-md',
        days ? 'min-h-[356px] pb-2' : 'min-h-[248px] @[650px]:min-h-[356px]'
      )}
    >
      {children ?? (
        <div
          className="flex flex-1 flex-col gap-6 motion-safe:animate-pulse"
          aria-busy="true"
        >
          <div className="h-10 w-32 rounded-xl bg-kallo-track" />
          <div className="flex-1 rounded-xl bg-kallo-track" />
        </div>
      )}
    </div>
  );
}

export function ProgressPlaceholder() {
  return (
    <div aria-hidden="true" className={PROGRESS_SECTION}>
      <div className="flex h-[76px] items-start justify-between @[620px]:h-10 @[620px]:items-center">
        <div className="h-4 w-24 rounded-full bg-kallo-track" />
        <div className="h-9 w-40 rounded-lg bg-kallo-track" />
      </div>
      <div className={PROGRESS_GRID}>
        <ProgressFrame />
        <ProgressFrame days />
      </div>
    </div>
  );
}
