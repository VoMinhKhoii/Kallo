'use client';

import { useTranslations } from 'next-intl';
import { heatmapTierFor } from '@/components/dashboard/progress/heatmap-colors';
import { TooltipContent } from '@/components/ui/tooltip';
import { useRegional } from '@/hooks/regional/use-regional';
import { formatDay } from '@/lib/core/regional/regional';
import type { HeatmapCell } from '@/lib/core/types/dashboard';

export interface HeatmapDayLabel {
  /** "Tue, Oct 20 · 1,240 kcal" — kcal only when something was logged. */
  heading: string;
  /** "On target", "Light day, Skipped", "Awaiting confirmation" — a name, no %. */
  status: string;
}

/** What a heatmap day says about itself: its date and kcal, then its status. */
export function useHeatmapDayLabel() {
  const t = useTranslations('dashboard.adherenceHeatmap');
  const regional = useRegional();

  const statusOf = (cell: HeatmapCell) => {
    if (cell.status === 'future') return t('future');
    if (cell.status === 'outside') return t('outside');
    if (cell.status === 'partial')
      return cell.skipped
        ? `${t(heatmapTierFor(cell.consumedRatio))}, ${t('skipped')}`
        : t('partial');
    if (cell.status !== 'logged' || cell.ratio === null) return t('notLogged');

    return t(heatmapTierFor(cell.ratio));
  };

  return (cell: HeatmapCell): HeatmapDayLabel => {
    const day = formatDay(regional, cell.date);
    const heading =
      cell.calories === null
        ? day
        : `${day} · ${t('kcal', { calories: Math.round(cell.calories) })}`;
    return { heading, status: statusOf(cell) };
  };
}

export function HeatmapDayTooltip({ label }: { label: HeatmapDayLabel }) {
  return (
    <TooltipContent
      side="top"
      className="flex flex-col items-center bg-kallo-text text-kallo-surface text-xs"
    >
      <span className="font-medium tabular-nums">{label.heading}</span>
      <span className="opacity-70">{label.status}</span>
    </TooltipContent>
  );
}
