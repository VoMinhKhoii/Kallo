import {
  dayKeyToUtcDate,
  shiftDayKey,
  weekdayIndex,
} from '@/lib/core/date/day-key';
import { MS_PER_DAY } from '@/lib/core/date/ms';
import type { WeekStart } from '@/lib/core/regional/regional';
import type { HeatmapCell, HeatmapData } from '@/lib/core/types/dashboard';
import { buildMonthHeaders } from './adherence';

function lastShownDay(days: HeatmapCell[]): string {
  const first = days[0].date;
  const yearEnd = `${first.slice(0, 4)}-12-31`;
  const isYear =
    first.endsWith('-01-01') && days[days.length - 1].date >= yearEnd;
  if (isYear) return yearEnd;
  return days.findLast((cell) => cell.status !== 'future')?.date ?? first;
}

export function startHeatmapWeeksOn(
  data: HeatmapData,
  weekStart: WeekStart
): HeatmapData {
  if (weekStart === 1) return data;
  const days = data.cells
    .flat()
    .filter((cell) => cell.status !== 'outside')
    .sort((a, b) => a.date.localeCompare(b.date));
  if (days.length === 0) return data;

  const byDate = new Map(days.map((cell) => [cell.date, cell]));
  const first = days[0].date;
  const last = lastShownDay(days);
  const floorToWeek = (date: string) =>
    shiftDayKey(date, -weekdayIndex(dayKeyToUtcDate(date), weekStart));
  const start = dayKeyToUtcDate(floorToWeek(first));
  const end = dayKeyToUtcDate(floorToWeek(last));
  const weeks = (end.getTime() - start.getTime()) / MS_PER_DAY / 7 + 1;

  const cells = Array.from({ length: 7 }, (_, day) =>
    Array.from({ length: weeks }, (_, week): HeatmapCell => {
      const date = shiftDayKey(floorToWeek(first), week * 7 + day);
      return (
        byDate.get(date) ?? {
          date,
          ratio: null,
          consumedRatio: null,
          calories: null,
          status: date < first ? 'outside' : 'future',
        }
      );
    })
  );
  return {
    cells,
    monthHeaders: buildMonthHeaders(
      start,
      end,
      dayKeyToUtcDate(first),
      dayKeyToUtcDate(last)
    ),
  };
}
