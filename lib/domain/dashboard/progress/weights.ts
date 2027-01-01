import { dayKeyToUtcDate, shiftDayKey } from '@/lib/core/date/day-key';
import { MS_PER_DAY } from '@/lib/core/date/ms';
import type {
  WeightGoalDirection,
  WeightSummaryData,
} from '@/lib/core/types/weight';
import { BASELINE_DAYS, type Period, type View } from './periods';

function weightChange(delta: number, goal: WeightGoalDirection) {
  const amount = Math.round(Math.abs(delta) * 10) / 10;
  const direction = amount < 0.25 ? 'flat' : delta < 0 ? 'down' : 'up';
  const towardGoal = goal === 'flat' ? amount <= 0.5 : direction === goal;
  const neutral = direction === 'flat' && goal !== 'flat';
  return {
    direction,
    amount,
    tone: neutral ? 'neutral' : towardGoal ? 'good' : 'bad',
  } as const;
}

function weightScale(values: number[], anchor: number) {
  const min = values.length ? Math.min(...values) : anchor - 1;
  const max = values.length ? Math.max(...values) : anchor + 1;
  const floor = (step: number) => Math.floor(min / step) * step;
  const step =
    [1, 2, 5, 10, 20, 50, 100].find((s) => floor(s) + 3 * s >= max) ?? 100;
  const low = floor(step);
  const rows = Math.max(2, Math.ceil((max - low) / step));
  const ticks = Array.from({ length: rows + 1 }, (_, i) => low + step * i);
  return { low, high: low + rows * step, ticks };
}

export function weightSeries(
  records: Map<string, number>,
  period: Period,
  view: View,
  today: string,
  coveredFrom: string,
  summary?: WeightSummaryData
) {
  const start = dayKeyToUtcDate(period.first).getTime();
  const readings = Array.from(records, ([date, kg]) => ({
    date,
    kg,
    index: (dayKeyToUtcDate(date).getTime() - start) / MS_PER_DAY,
  }));
  const previous = readings.findLast(({ date }) => date < period.first);
  const points = readings.filter(
    ({ date }) => date >= period.first && date <= period.last
  );
  const from =
    view === 'month' ? shiftDayKey(period.first, -BASELINE_DAYS) : period.first;
  const before = previous && previous.date >= from ? previous : undefined;
  const line = before && points.length ? [before, ...points] : points;
  const lastKnown =
    summary?.currentWeightDate && summary.currentWeightDate <= today
      ? summary.currentWeight
      : undefined;
  const current =
    points.at(-1)?.kg ??
    (today <= period.last ? (previous?.kg ?? lastKnown) : undefined);
  const goal = summary?.goalDirection ?? 'flat';
  const change =
    (before || coveredFrom <= from) && line.length > 1
      ? weightChange(line.at(-1)!.kg - line[0].kg, goal)
      : null;
  return {
    current,
    change,
    points,
    line,
    scale: weightScale(
      line.map(({ kg }) => kg),
      previous?.kg ?? summary?.weightPlaceholder ?? 65
    ),
  };
}
