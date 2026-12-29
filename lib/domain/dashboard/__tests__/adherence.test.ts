import { describe, expect, it } from 'vitest';
import {
  buildCalorieAdherenceHeatmap,
  buildCalorieAdherenceHeatmapData,
  getLocalDateKey,
} from '@/lib/domain/dashboard/adherence';

describe('getLocalDateKey', () => {
  it('converts UTC instants into the user local date', () => {
    expect(getLocalDateKey(new Date('2026-04-22T18:00:00.000Z'), -420)).toBe(
      '2026-04-23'
    );
  });
});

describe('buildCalorieAdherenceHeatmap', () => {
  it('maps daily calories to target ratios in Monday-first rows', () => {
    const heatmap = buildCalorieAdherenceHeatmap({
      range: '30d',
      timezoneOffset: 0,
      calorieTarget: 2000,
      now: new Date('2026-04-23T12:00:00.000Z'),
      dailyCalories: [
        { date: '2026-04-21', calories: 1800 },
        { date: '2026-04-22', calories: 2000 },
        { date: '2026-04-23', calories: 2400 },
      ],
    });

    expect(heatmap).toHaveLength(7);
    expect(heatmap[0]).toHaveLength(5);
    expect(heatmap[1][4]).toBe(0.9);
    expect(heatmap[2][4]).toBe(1);
    expect(heatmap[3][4]).toBe(1.2);
  });

  it('leaves missing log days and missing targets empty', () => {
    const heatmap = buildCalorieAdherenceHeatmap({
      range: '30d',
      timezoneOffset: 0,
      calorieTarget: null,
      now: new Date('2026-04-23T12:00:00.000Z'),
      dailyCalories: [{ date: '2026-04-23', calories: 2000 }],
    });

    expect(heatmap.flat().every((value) => value === null)).toBe(true);
  });

  it('marks under-logged days as partial and leaves their ratio empty', () => {
    const data = buildCalorieAdherenceHeatmapData({
      range: '30d',
      timezoneOffset: 0,
      calorieTarget: 2000,
      now: new Date('2026-04-23T12:00:00.000Z'),
      dailyCalories: [
        { date: '2026-04-22', calories: 2000 },
        { date: '2026-04-23', calories: 400 }, // < 85% of target
      ],
    });

    expect(data.cells[2][4]).toMatchObject({
      date: '2026-04-22',
      status: 'logged',
      ratio: 1,
    });
    expect(data.cells[3][4]).toMatchObject({
      date: '2026-04-23',
      status: 'partial',
      ratio: null,
      calories: 400,
    });
    expect(data.cells[2][4].calories).toBe(2000);
    // An empty day carries no kcal at all, not a zero.
    expect(data.cells[0][4].calories).toBeNull();
  });

  it('flags only a day that is still waiting as skipped', () => {
    const cells = buildCalorieAdherenceHeatmapData({
      range: '30d',
      timezoneOffset: 0,
      calorieTarget: 2000,
      now: new Date('2026-04-23T12:00:00.000Z'),
      dailyCalories: [
        { date: '2026-04-19', calories: 900 },
        { date: '2026-04-20', calories: 900 },
        { date: '2026-04-21', calories: 900 },
        { date: '2026-04-22', calories: 1900 },
      ],
      markedDates: new Set(['2026-04-21']),
      skippedDates: new Set([
        '2026-04-18',
        '2026-04-20',
        '2026-04-21',
        '2026-04-22',
      ]),
    }).cells.flat();
    const on = (date: string) => cells.find((cell) => cell.date === date);

    expect(on('2026-04-20')).toEqual({
      date: '2026-04-20',
      ratio: null,
      consumedRatio: 0.45,
      calories: 900,
      status: 'partial',
      hasCheatMeal: false,
      skipped: true,
    });
    expect(on('2026-04-21')).toMatchObject({ status: 'logged', ratio: 0.45 });
    expect(on('2026-04-22')).toMatchObject({ status: 'logged', ratio: 0.95 });
    for (const date of [
      '2026-04-18',
      '2026-04-19',
      '2026-04-21',
      '2026-04-22',
    ]) {
      expect(on(date)).toBeDefined();
      expect(on(date)).not.toHaveProperty('skipped');
    }
  });

  it('keeps a skipped day skipped when no other day in the range is complete', () => {
    const cells = buildCalorieAdherenceHeatmapData({
      range: '30d',
      timezoneOffset: 0,
      calorieTarget: 2000,
      now: new Date('2026-04-23T12:00:00.000Z'),
      dailyCalories: [
        { date: '2026-04-20', calories: 900 },
        { date: '2026-04-21', calories: 900 },
      ],
      skippedDates: new Set(['2026-04-20']),
    }).cells.flat();
    const on = (date: string) => cells.find((cell) => cell.date === date);

    expect(on('2026-04-20')).toMatchObject({
      status: 'partial',
      ratio: null,
      skipped: true,
    });
    expect(on('2026-04-21')).toMatchObject({ status: 'logged', ratio: 0.45 });
  });

  it('never calls today skipped, even after a flight west', () => {
    const today = buildCalorieAdherenceHeatmapData({
      range: '30d',
      timezoneOffset: 0,
      calorieTarget: 2000,
      now: new Date('2026-04-23T12:00:00.000Z'),
      dailyCalories: [
        { date: '2026-04-22', calories: 2000 },
        { date: '2026-04-23', calories: 900 },
      ],
      skippedDates: new Set(['2026-04-23']),
    })
      .cells.flat()
      .find((cell) => cell.date === '2026-04-23');

    expect(today).toMatchObject({ status: 'partial' });
    expect(today).not.toHaveProperty('skipped');
  });

  it('flags a cheat day on its logged cell so the UI can decorate it', () => {
    const data = buildCalorieAdherenceHeatmapData({
      range: '30d',
      timezoneOffset: 0,
      calorieTarget: 2000,
      now: new Date('2026-04-23T12:00:00.000Z'),
      dailyCalories: [
        { date: '2026-04-22', calories: 2000, hasCheatMeal: false },
        { date: '2026-04-23', calories: 3500, hasCheatMeal: true },
      ],
    });

    expect(data.cells[2][4]).toMatchObject({
      date: '2026-04-22',
      status: 'logged',
      hasCheatMeal: false,
    });
    expect(data.cells[3][4]).toMatchObject({
      date: '2026-04-23',
      status: 'logged',
      hasCheatMeal: true,
    });
  });

  it('builds year heatmap data with future and outside padding cells', () => {
    const heatmap = buildCalorieAdherenceHeatmapData({
      range: 'year',
      timezoneOffset: 0,
      calorieTarget: 2000,
      now: new Date('2026-04-23T12:00:00.000Z'),
      dailyCalories: [{ date: '2026-04-23', calories: 2000 }],
    });

    expect(heatmap.cells).toHaveLength(7);
    expect(heatmap.monthHeaders.at(0)?.month).toBe('Jan');
    expect(heatmap.monthHeaders.some((header) => header.month === 'Apr')).toBe(
      true
    );
    expect(heatmap.cells[0][0].status).toBe('outside');
    expect(heatmap.cells[3][16]).toMatchObject({
      date: '2026-04-23',
      ratio: 1,
      status: 'logged',
    });
    expect(heatmap.cells.flat().some((cell) => cell.status === 'future')).toBe(
      true
    );
  });

  it('draws a fitted day range as full weeks, Monday to today', () => {
    // 2026-10-28 is a Wednesday; 143 days back to Monday 2026-06-08.
    const heatmap = buildCalorieAdherenceHeatmapData({
      range: '143d',
      timezoneOffset: 0,
      calorieTarget: 2000,
      now: new Date('2026-10-28T12:00:00.000Z'),
      dailyCalories: [{ date: '2026-06-08', calories: 2000 }],
    });

    expect(heatmap.cells[0]).toHaveLength(21);
    expect(heatmap.cells[0][0]).toMatchObject({
      date: '2026-06-08',
      status: 'logged',
    });
    expect(heatmap.cells[2][20].date).toBe('2026-10-28');
    expect(
      heatmap.cells.flat().filter((cell) => cell.status === 'outside')
    ).toHaveLength(0);
  });

  it('keeps a month that appears in two years as two headers', () => {
    const heatmap = buildCalorieAdherenceHeatmapData({
      range: '371d',
      timezoneOffset: 0,
      calorieTarget: 2000,
      now: new Date('2026-10-28T12:00:00.000Z'),
      dailyCalories: [],
    });

    const months = heatmap.monthHeaders.map((header) => header.month);
    expect(months.filter((month) => month === 'Oct')).toHaveLength(2);
    expect(months.at(0)).toBe('Oct');
    expect(months).toContain('Mar');
    expect(heatmap.monthHeaders.at(-1)?.startColumn).toBeGreaterThan(
      heatmap.monthHeaders.at(0)?.startColumn ?? 0
    );
  });
});
