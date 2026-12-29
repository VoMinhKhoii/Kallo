import type { WeekStart } from '@/lib/core/regional/regional';

export interface WeekStrip {
  days: string[];
}

export interface WeekDateRange {
  start: string;
  end: string;
}

/**
 * Converts a YYYY-MM-DD date string to a local Date object at midnight.
 */
export function dateStringToDate(dateStr: string): Date {
  const [year, month, day] = dateStr.split('-').map(Number);
  return new Date(year, month - 1, day);
}

/**
 * Converts a Date object to YYYY-MM-DD format using local time.
 */
export function dateToDateString(date: Date): string {
  return todayDateString(date);
}

function dateStringToUtcDayNumber(dateStr: string): number {
  const [year, month, day] = dateStr.split('-').map(Number);
  return Date.UTC(year, month - 1, day) / (1000 * 60 * 60 * 24);
}

export function addDays(dateStr: string, days: number): string {
  const date = dateStringToDate(dateStr);
  date.setDate(date.getDate() + days);
  return dateToDateString(date);
}

/**
 * Returns a date string in YYYY-MM-DD format.
 */
export function todayDateString(date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function daysBeforeFirstWeek(firstOfMonth: Date, weekStart: WeekStart): number {
  return (weekStart + 7 - firstOfMonth.getDay()) % 7;
}

export function weekOfMonth(dateStr: string, weekStart: WeekStart): number {
  const date = dateStringToDate(dateStr);
  const day = date.getDate();
  const partial = daysBeforeFirstWeek(
    new Date(date.getFullYear(), date.getMonth(), 1),
    weekStart
  );
  if (partial === 0) return Math.ceil(day / 7);
  return day <= partial ? 1 : Math.ceil((day - partial) / 7) + 1;
}

/**
 * Returns a month key in MM-YYYY format.
 * Example: "05-2026"
 */
export function getSelectedMonthKey(dateStr: string): string {
  const date = dateStringToDate(dateStr);
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const year = date.getFullYear();
  return `${month}-${year}`;
}

/**
 * Returns a week key in MM-YYYY-wN format.
 * Example: "05-2026-w1"
 */
export function getSelectedWeekKey(
  dateStr: string,
  weekStart: WeekStart
): string {
  const monthKey = getSelectedMonthKey(dateStr);
  const week = weekOfMonth(dateStr, weekStart);
  return `${monthKey}-w${week}`;
}

export function getWeekDateRange(input: {
  year: number;
  month: number;
  weekNumber: number;
  weekStart: WeekStart;
}): WeekDateRange {
  const monthIndex = input.month - 1;
  const firstOfMonth = new Date(input.year, monthIndex, 1);
  const partial = daysBeforeFirstWeek(firstOfMonth, input.weekStart);
  const daysInMonth = new Date(input.year, input.month, 0).getDate();

  let startDay: number;
  let endDay: number;

  if (partial === 0) {
    startDay = (input.weekNumber - 1) * 7 + 1;
    endDay = Math.min(input.weekNumber * 7, daysInMonth);
  } else if (input.weekNumber === 1) {
    startDay = 1;
    endDay = partial;
  } else {
    startDay = partial + (input.weekNumber - 2) * 7 + 1;
    endDay = Math.min(partial + (input.weekNumber - 1) * 7, daysInMonth);
  }

  return {
    start: dateToDateString(new Date(input.year, monthIndex, startDay)),
    end: dateToDateString(new Date(input.year, monthIndex, endDay)),
  };
}

export function getWeekStart(dateStr: string): string {
  const date = dateStringToDate(dateStr);
  const dayOfWeek = date.getDay();
  const daysSinceMonday = dayOfWeek === 0 ? 6 : dayOfWeek - 1;
  date.setDate(date.getDate() - daysSinceMonday);
  return dateToDateString(date);
}

export function addWeeks(weekStart: string, weeks: number): string {
  return addDays(weekStart, weeks * 7);
}

export function weekDistanceInWeeks(
  olderWeekStart: string,
  newerWeekStart: string
) {
  return Math.round(
    (dateStringToUtcDayNumber(newerWeekStart) -
      dateStringToUtcDayNumber(olderWeekStart)) /
      7
  );
}

export function clampWeekStartToCurrent(
  weekStart: string,
  currentWeekStart: string
): string {
  return weekStart > currentWeekStart ? currentWeekStart : weekStart;
}

export function buildWeekStripFromStart(weekStart: string): WeekStrip {
  const start = getWeekStart(weekStart);
  const days: string[] = [];

  for (let i = 0; i < 7; i++) {
    days.push(addDays(start, i));
  }

  return { days };
}

/**
 * Builds a 7-day strip with `anchor` placed at index 3 (the visual center).
 * Used by the mobile chip so a double-tap on the chip's old position lands on
 * the currently selected date instead of an adjacent day.
 */
export function buildCenteredStripFromAnchor(anchor: string): WeekStrip {
  const start = addDays(anchor, -3);
  const days: string[] = [];

  for (let i = 0; i < 7; i++) {
    days.push(addDays(start, i));
  }

  return { days };
}

/**
 * Builds consecutive Monday–Sunday week strips spanning the full range of the
 * provided dates. The returned strips are sorted oldest-first.
 */
export function buildWeekStrips(allDates: string[]): WeekStrip[] {
  if (allDates.length === 0) return [];

  const sorted = [...allDates].sort();
  const minWeekStart = getWeekStart(sorted[0]);
  const maxWeekStart = getWeekStart(sorted[sorted.length - 1]);
  const weekCount = weekDistanceInWeeks(minWeekStart, maxWeekStart);
  const strips: WeekStrip[] = [];

  for (let i = 0; i <= weekCount; i++) {
    strips.push(buildWeekStripFromStart(addWeeks(minWeekStart, i)));
  }

  return strips;
}
