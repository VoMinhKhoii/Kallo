import { X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { useRegional } from '@/hooks/regional/use-regional';
import { formatDay, formatShortDay } from '@/lib/core/regional/regional';
import type { ProgressDay } from '@/lib/domain/dashboard/progress/progress';

export interface DaySelection {
  picked?: ProgressDay;
  onPick: (date?: string) => void;
}

interface FigureProps extends DaySelection {
  value: string;
  unit: string;
  change?: ReactNode;
  children?: ReactNode;
}

export function ProgressFigure({
  value,
  unit,
  picked,
  onPick,
  change,
  children,
}: FigureProps) {
  const regional = useRegional();
  const t = useTranslations('dashboard.progressView');
  return (
    <div className="@container flex min-h-11 flex-wrap items-center justify-between gap-x-2">
      <div
        aria-live="polite"
        aria-atomic="true"
        className="flex flex-wrap items-baseline gap-x-1.5 gap-y-1"
      >
        <span className="font-sans-display text-hero text-kallo-text tabular-nums">
          {value}
        </span>
        <span className="text-kallo-text-muted text-sm leading-tight">
          {unit}
        </span>
        {!picked && change}
      </div>
      {picked ? (
        <button
          type="button"
          onClick={() => onPick()}
          aria-label={t('clear', { date: formatDay(regional, picked.date) })}
          className="flex min-h-9 items-center gap-1.5 rounded-xl px-1 text-right text-kallo-text-muted text-xs hover:bg-kallo-hover hover:text-kallo-text focus-visible:outline-kallo-accent"
        >
          <span className="hidden @[340px]:inline">
            {formatDay(regional, picked.date)}
          </span>
          <span className="@[340px]:hidden">
            {formatShortDay(regional, picked.date)}
          </span>
          <X className="size-icon-small shrink-0" aria-hidden />
        </button>
      ) : (
        children
      )}
    </div>
  );
}
