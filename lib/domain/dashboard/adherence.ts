import {
  dayKeyToUtcDate,
  toLocalDayKey,
  toUtcDayKey,
  weekdayIndex,
} from '@/lib/core/date/day-key';
import { MS_PER_DAY } from '@/lib/core/date/ms';
import { formatMonthName, resolveRegional } from '@/lib/core/regional/regional';
import type {
  HeatmapCell,
  HeatmapData,
  HeatmapMonthHeader,
  HeatmapRange,
} from '@/lib/core/types/dashboard';
import {
  classifyDayCompleteness,
  isLikelyPartialDay,
} from '@/lib/domain/nutrition/pattern/completeness';

const ENGLISH = resolveRegional('en');

export interface DailyCalories {
  date: string;
  calories: number;
  /** Whether any meal that day was a cheat meal. */
  hasCheatMeal?: boolean;
}

interface BuildCalorieAdherenceHeatmapInput {
  range: HeatmapRange;
  dailyCalories: DailyCalories[];
  calorieTarget: number | null;
  timezoneOffset: number;
  /** Local dates the user attested were fully logged ("Mình ăn đủ rồi"). */
  markedDates?: ReadonlySet<string>;
  skippedDates?: ReadonlySet<string>;
  now?: Date;
}

/**
 * Fallback calorie target for the per-day ring's progress fill when the profile
 * has none yet (onboarding incomplete). Mirrors the dashboard client's
 * DEFAULT_PROFILE calorie target so the ring and the calorie card agree.
 */
const DEFAULT_RING_CALORIE_TARGET = 2000;

function addDays(date: Date, days: number): Date {
  return new Date(date.getTime() + days * MS_PER_DAY);
}

function daysBetween(start: Date, end: Date): number {
  return Math.round((end.getTime() - start.getTime()) / MS_PER_DAY);
}

function startOfMondayWeek(date: Date): Date {
  const day = date.getUTCDay();
  const diffToMonday = day === 0 ? -6 : 1 - day;
  return addDays(date, diffToMonday);
}

function startOfLocalYear(endKey: string): Date {
  return new Date(Date.UTC(Number(endKey.slice(0, 4)), 0, 1));
}

function endOfLocalYear(endKey: string): Date {
  return new Date(Date.UTC(Number(endKey.slice(0, 4)), 11, 31));
}

function getRangeBounds(
  range: HeatmapRange,
  endDate: Date,
  endKey: string
): { startDate: Date; rangeEndDate: Date } {
  if (range === 'year') {
    return {
      startDate: startOfLocalYear(endKey),
      rangeEndDate: endOfLocalYear(endKey),
    };
  }

  return {
    startDate: addDays(endDate, -(Number.parseInt(range, 10) - 1)),
    rangeEndDate: endDate,
  };
}

export function buildMonthHeaders(
  startWeek: Date,
  endWeek: Date,
  rangeStart: Date,
  rangeEnd: Date
): HeatmapMonthHeader[] {
  const headers = new Map<string, HeatmapMonthHeader>();

  for (
    let current = startWeek;
    current.getTime() <= addDays(endWeek, 6).getTime();
    current = addDays(current, 1)
  ) {
    if (
      current.getTime() < rangeStart.getTime() ||
      current.getTime() > rangeEnd.getTime()
    ) {
      continue;
    }

    const monthIndex = current.getUTCMonth() + 1;
    const month = formatMonthName(ENGLISH, monthIndex);
    const column = Math.floor(daysBetween(startWeek, current) / 7);
    // Keyed by year too: a span past ~11 months holds the same month twice
    // (Oct 2025 and Oct 2026), which must stay two headers.
    const key = `${current.getUTCFullYear()}-${monthIndex}`;
    const existing = headers.get(key);

    if (!existing) {
      headers.set(key, { month, monthIndex, startColumn: column, span: 1 });
      continue;
    }

    existing.span = column - existing.startColumn + 1;
  }

  return Array.from(headers.values());
}

export function getLocalDateKey(date: Date, timezoneOffset: number): string {
  return toLocalDayKey(date, timezoneOffset);
}

export function buildCalorieAdherenceHeatmapData({
  range,
  dailyCalories,
  calorieTarget,
  timezoneOffset,
  markedDates,
  skippedDates,
  now = new Date(),
}: BuildCalorieAdherenceHeatmapInput): HeatmapData {
  const endKey = getLocalDateKey(now, timezoneOffset);
  const endDate = dayKeyToUtcDate(endKey);
  const { startDate, rangeEndDate } = getRangeBounds(range, endDate, endKey);
  const startWeek = startOfMondayWeek(startDate);
  const endWeek = startOfMondayWeek(rangeEndDate);
  const weekCount = Math.floor(daysBetween(startWeek, endWeek) / 7) + 1;

  const cells: HeatmapCell[][] = Array.from({ length: 7 }, (_, dayIndex) =>
    Array.from({ length: weekCount }, (_, weekIndex): HeatmapCell => {
      const date = addDays(startWeek, weekIndex * 7 + dayIndex);
      const dateKey = toUtcDayKey(date);
      const status =
        date.getTime() < startDate.getTime()
          ? 'outside'
          : date.getTime() > endDate.getTime()
            ? 'future'
            : 'unlogged';

      return {
        date: dateKey,
        ratio: null,
        consumedRatio: null,
        calories: null,
        status,
      };
    })
  );

  const caloriesByDate = new Map(
    dailyCalories.map((day) => [day.date, day.calories])
  );
  const cheatByDate = new Map(
    dailyCalories.map((day) => [day.date, Boolean(day.hasCheatMeal)])
  );
  const hasTarget = calorieTarget !== null && calorieTarget > 0;
  // consumedRatio (the per-day ring's progress fill) falls back to the same
  // default the client uses when onboarding hasn't set a target yet, so the ring
  // still tracks intake. The gated `ratio` (consistency colour grading) keeps
  // requiring a REAL target and stays null without one.
  const ringTarget =
    calorieTarget && calorieTarget > 0
      ? calorieTarget
      : DEFAULT_RING_CALORIE_TARGET;
  // Days under-logged relative to the target are marked 'partial' so they are
  // neither colour-graded as a low-intake day nor counted toward adherence.
  // A day the user attested is exempt: it grades and counts at its real
  // calories, which is the whole point of the attestation.
  const { partialDates } = classifyDayCompleteness(
    dailyCalories,
    calorieTarget,
    {
      markedDates,
    }
  );

  for (
    let current = startDate;
    current.getTime() <= endDate.getTime();
    current = addDays(current, 1)
  ) {
    const key = toUtcDayKey(current);
    const calories = caloriesByDate.get(key);
    if (calories === undefined) continue;

    const weekIndex = Math.floor(daysBetween(startWeek, current) / 7);
    const dayIndex = weekdayIndex(current, 1);
    // Raw progress (consumed ÷ effective target), ungated — drives the ring.
    const consumedRatio = calories / ringTarget;

    if (!hasTarget) {
      // No real target: can't colour-grade adherence, but the day IS logged and
      // the ring shows real progress — expose both. ratio stays null (ungradable).
      cells[dayIndex][weekIndex] = {
        ...cells[dayIndex][weekIndex],
        consumedRatio,
        calories,
        status: 'logged',
      };
      continue;
    }

    const isSkipped =
      key !== endKey &&
      skippedDates?.has(key) === true &&
      isLikelyPartialDay(calories, calorieTarget, markedDates?.has(key));
    const isPartial = isSkipped || partialDates.has(key);
    cells[dayIndex][weekIndex] = {
      date: key,
      ratio: isPartial ? null : calories / calorieTarget,
      consumedRatio,
      calories,
      status: isPartial ? 'partial' : 'logged',
      hasCheatMeal: cheatByDate.get(key) ?? false,
      ...(isSkipped && { skipped: true }),
    };
  }

  return {
    cells,
    monthHeaders: buildMonthHeaders(
      startWeek,
      endWeek,
      startDate,
      rangeEndDate
    ),
  };
}

/** Returns transposed heatmap data: 7 rows (Mon-Sun) x N week columns. */
export function buildCalorieAdherenceHeatmap(
  input: BuildCalorieAdherenceHeatmapInput
): (number | null)[][] {
  return buildCalorieAdherenceHeatmapData(input).cells.map((row) =>
    row.map((cell) => (cell.status === 'logged' ? cell.ratio : null))
  );
}
