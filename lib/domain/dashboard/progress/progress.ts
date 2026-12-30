import {
  dayKeyToUtcDate,
  shiftDayKey,
  weekdayIndex,
} from '@/lib/core/date/day-key';
import type { WeekStart } from '@/lib/core/regional/regional';
import type { HeatmapCell, HeatmapData } from '@/lib/core/types/dashboard';
import type { WeightSummaryData } from '@/lib/core/types/weight';
import { PARTIAL_DAY_FRACTION } from '@/lib/domain/nutrition/pattern/completeness';
import { HISTORY_DAYS, periodsFor, RECENT_DAYS, type View } from './periods';
import { weightSeries } from './weights';

export const PROGRESS_RANGE = `${RECENT_DAYS}d` as const;
export const ARCHIVE_RANGE = `${HISTORY_DAYS}d` as const;
export type ProgressView = View;
export type DayMark = 'onTarget' | 'under' | 'over';

interface Records {
  heatmap?: HeatmapData;
  weight?: WeightSummaryData;
}

function markOf(cell: HeatmapCell | undefined): DayMark | null {
  if (cell?.status === 'partial') return 'under';
  if (cell?.status !== 'logged' || cell.ratio === null) return null;
  if (cell.ratio > 1.15) return 'over';
  return cell.ratio >= PARTIAL_DAY_FRACTION ? 'onTarget' : 'under';
}

export function progressHistory(
  today: string,
  recent: Records,
  archive?: Required<Records>,
  archiveFailed = false
) {
  const days = new Map<string, HeatmapCell>();
  const weights = new Map<string, number>();
  const cutoff = shiftDayKey(today, 1 - RECENT_DAYS);
  const coveredFrom = archive ? shiftDayKey(today, 1 - HISTORY_DAYS) : cutoff;
  function add({ heatmap, weight }: Records, first: string, end: string) {
    for (const cell of heatmap?.cells.flat() ?? []) {
      if (
        cell.date >= first &&
        cell.date <= end &&
        (cell.status === 'logged' || cell.status === 'partial')
      ) {
        days.set(cell.date, cell);
      }
    }
    weight?.weightDates.forEach((date, i) => {
      if (date >= first && date <= end) weights.set(date, weight.weights[i]);
    });
  }
  if (archive) add(archive, coveredFrom, shiftDayKey(cutoff, -1));
  add(recent, cutoff, today);
  const earliest = [...days.keys(), ...weights.keys()].sort()[0];
  const periods = (view: View) =>
    periodsFor(
      view,
      today,
      earliest,
      coveredFrom,
      archive
        ? 'loaded'
        : archiveFailed
          ? 'failed'
          : recent.heatmap && recent.weight
            ? 'recent'
            : 'incomplete'
    );
  const views = { month: periods('month'), ninetyDays: periods('ninetyDays') };

  function page(view: View, index: number, weekStart: WeekStart) {
    const periods = views[view];
    const position = Math.min(index, periods.length - 1);
    const period = periods[position];
    const lead = weekdayIndex(dayKeyToUtcDate(period.first), weekStart);
    const counts = { onTarget: 0, under: 0, over: 0 };
    const dates = [];
    for (
      let date = period.first;
      date <= period.last;
      date = shiftDayKey(date, 1)
    ) {
      const cell = days.get(date);
      const mark = date === today ? null : markOf(cell);
      if (mark) counts[mark]++;
      const unconfirmed = cell?.status === 'partial' && date < today;
      dates.push({
        date,
        mark,
        isToday: date === today,
        future: date > today,
        kg: weights.get(date),
        calories: cell?.calories ?? null,
        unconfirmed,
        skipped: unconfirmed && !!cell.skipped,
        waiting: unconfirmed && !cell.skipped,
      });
    }
    const months = dates.flatMap(({ date }, i) =>
      date.endsWith('-01') || (i === 0 && Number(date.slice(-2)) <= 15)
        ? [i]
        : []
    );
    const waiting = dates.filter((day) => day.waiting).reverse();
    const weight = weightSeries(
      weights,
      period,
      view,
      today,
      coveredFrom,
      recent.weight?.weightPlaceholder ?? 65,
      recent.weight?.goalDirection ?? 'flat'
    );
    return {
      ...period,
      position,
      view,
      dates,
      lead,
      months,
      counts,
      waiting,
      weight,
      hasEarlier: position + 1 < periods.length,
      weeks: Math.ceil((lead + dates.length) / 7),
    };
  }

  return { views, page };
}

export type ProgressPage = ReturnType<
  ReturnType<typeof progressHistory>['page']
>;
export type ProgressDay = ProgressPage['dates'][number];
