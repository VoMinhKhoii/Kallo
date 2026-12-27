import { describe, expect, it } from 'vitest';
import { dayKeyToUtcDate, shiftDayKey } from '@/lib/core/date/day-key';
import type { HeatmapData, HeatmapRange } from '@/lib/core/types/dashboard';
import { buildCalorieAdherenceHeatmapData } from '../adherence';
import { startHeatmapWeeksOn } from '../heatmap-weeks';
import shared from './heatmap-weeks.json';

const fromServer = (range: HeatmapRange, today: string) =>
  buildCalorieAdherenceHeatmapData({
    range,
    dailyCalories: [
      { date: today, calories: 1900 },
      { date: shiftDayKey(today, -9), calories: 2100 },
    ],
    calorieTarget: 2000,
    timezoneOffset: 0,
    now: new Date(`${today}T12:00:00Z`),
  });

const shown = (data: HeatmapData) =>
  data.cells.flat().filter((cell) => cell.status !== 'outside');

describe('startHeatmapWeeksOn', () => {
  it.each([
    ['30d', '2026-12-24'],
    ['90d', '2026-12-26'],
    ['90d', '2027-01-03'],
    ['90d', '2026-03-31'],
    ['year', '2026-12-24'],
    ['year', '2026-01-01'],
  ] as const)(
    '%s on %s keeps every day, one per row weekday',
    (range, today) => {
      const server = fromServer(range, today);
      for (const weekStart of [0, 6] as const) {
        const moved = startHeatmapWeeksOn(server, weekStart);
        moved.cells.forEach((row, day) => {
          for (const cell of row) {
            expect(dayKeyToUtcDate(cell.date).getUTCDay()).toBe(
              (weekStart + day) % 7
            );
          }
        });
        const past = (data: HeatmapData) =>
          shown(data)
            .filter((cell) => cell.status !== 'future')
            .sort((a, b) => a.date.localeCompare(b.date));
        expect(past(moved)).toEqual(past(server));
        const lastWeek = moved.cells.map((row) => row.at(-1)?.date ?? '');
        const last = range === 'year' ? `${today.slice(0, 4)}-12-31` : today;
        expect(lastWeek[0] <= last && last <= lastWeek[6]).toBe(true);
      }
    }
  );

  it('labels each month over its own weeks', () => {
    const { monthHeaders } = startHeatmapWeeksOn(
      fromServer('30d', '2026-12-24'),
      0
    );
    expect(monthHeaders).toEqual([
      { month: 'Nov', monthIndex: 11, startColumn: 0, span: 2 },
      { month: 'Dec', monthIndex: 12, startColumn: 1, span: 4 },
    ]);
  });

  it('leaves a Monday week untouched', () => {
    const server = fromServer('30d', '2026-12-24');
    expect(startHeatmapWeeksOn(server, 1)).toBe(server);
  });

  it('matches the cases Flutter runs', () => {
    const input = shared.input as HeatmapData;
    expect(startHeatmapWeeksOn(input, 0)).toEqual(shared.sunday);
    expect(startHeatmapWeeksOn(input, 6)).toEqual(shared.saturday);
  });
});
