import { describe, expect, it } from 'vitest';
import {
  addWeeks,
  buildWeekStripFromStart,
  buildWeekStrips,
  clampWeekStartToCurrent,
  dateStringToDate,
  dateToDateString,
  getSelectedMonthKey,
  getSelectedWeekKey,
  getWeekDateRange,
  getWeekStart,
  todayDateString,
  weekDistanceInWeeks,
  weekOfMonth,
} from '../timeline-utils';

describe('timeline-utils', () => {
  describe('dateStringToDate', () => {
    it('converts YYYY-MM-DD to local Date at midnight', () => {
      const result = dateStringToDate('2026-05-03');
      expect(result.getFullYear()).toBe(2026);
      expect(result.getMonth()).toBe(4); // 0-indexed
      expect(result.getDate()).toBe(3);
      expect(result.getHours()).toBe(0);
      expect(result.getMinutes()).toBe(0);
      expect(result.getSeconds()).toBe(0);
    });

    it('handles single-digit months and days', () => {
      const result = dateStringToDate('2026-01-05');
      expect(result.getFullYear()).toBe(2026);
      expect(result.getMonth()).toBe(0);
      expect(result.getDate()).toBe(5);
    });
  });

  describe('dateToDateString', () => {
    it('converts Date to YYYY-MM-DD using local time', () => {
      const date = new Date(2026, 4, 3, 12, 0, 0);
      const result = dateToDateString(date);
      expect(result).toBe('2026-05-03');
    });

    it('round-trips with dateStringToDate', () => {
      const original = '2026-05-03';
      const date = dateStringToDate(original);
      const result = dateToDateString(date);
      expect(result).toBe(original);
    });
  });

  describe('todayDateString', () => {
    it('returns date in YYYY-MM-DD format', () => {
      const result = todayDateString();
      expect(result).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    });

    it('formats a specific date correctly', () => {
      const date = new Date(2026, 4, 3, 12, 0, 0);
      expect(todayDateString(date)).toBe('2026-05-03');
    });
  });

  describe('weekOfMonth', () => {
    it('counts from the chosen first day of the week', () => {
      expect(weekOfMonth('2026-12-05', 0)).toBe(1);
      expect(weekOfMonth('2026-12-06', 0)).toBe(2);
      expect(weekOfMonth('2026-12-06', 1)).toBe(1);
      expect(
        getWeekDateRange({ year: 2026, month: 12, weekNumber: 2, weekStart: 0 })
      ).toEqual({ start: '2026-12-06', end: '2026-12-12' });
    });

    it('calculates week 5 for the 31st', () => {
      expect(weekOfMonth('2026-05-31', 1)).toBe(5);
    });

    it('calculates week 1 for the 1st', () => {
      expect(weekOfMonth('2026-05-01', 1)).toBe(1);
    });

    it('calculates week 2 for the 8th', () => {
      expect(weekOfMonth('2026-05-08', 1)).toBe(2);
    });
  });

  describe('getSelectedMonthKey', () => {
    it('returns month key in MM-YYYY format', () => {
      expect(getSelectedMonthKey('2026-05-03')).toBe('05-2026');
    });

    it('handles January correctly', () => {
      expect(getSelectedMonthKey('2026-01-15')).toBe('01-2026');
    });
  });

  describe('getSelectedWeekKey', () => {
    it('returns week key in MM-YYYY-wN format', () => {
      expect(getSelectedWeekKey('2026-05-03', 1)).toBe('05-2026-w1');
    });

    it('calculates week correctly for end of month', () => {
      expect(getSelectedWeekKey('2026-05-31', 1)).toBe('05-2026-w5');
    });
  });

  describe('getWeekDateRange', () => {
    it('returns partial first week up to the day before first Monday', () => {
      // May 2026: May 1 = Friday, first Monday = May 4
      // Week 1 = May 1–3
      expect(
        getWeekDateRange({ year: 2026, month: 5, weekNumber: 1, weekStart: 1 })
      ).toEqual({
        start: '2026-05-01',
        end: '2026-05-03',
      });
    });

    it('returns the full Mon–Sun range for a middle week', () => {
      // Week 2 = May 4–10
      expect(
        getWeekDateRange({ year: 2026, month: 5, weekNumber: 2, weekStart: 1 })
      ).toEqual({
        start: '2026-05-04',
        end: '2026-05-10',
      });
    });

    it('clamps the final week to the end of the month', () => {
      // Week 5 = May 25–31
      expect(
        getWeekDateRange({ year: 2026, month: 5, weekNumber: 5, weekStart: 1 })
      ).toEqual({
        start: '2026-05-25',
        end: '2026-05-31',
      });
    });

    it('handles a month starting on Monday (no partial first week)', () => {
      // June 2026: June 1 = Monday → daysBeforeFirstMonday = 0 → pure 7-day weeks
      // Week 1 = June 1–7
      expect(
        getWeekDateRange({ year: 2026, month: 6, weekNumber: 1, weekStart: 1 })
      ).toEqual({
        start: '2026-06-01',
        end: '2026-06-07',
      });
    });
  });

  describe('week strip navigation helpers', () => {
    it('returns the Monday week start for any day in a week', () => {
      expect(getWeekStart('2026-05-03')).toBe('2026-04-27');
      expect(getWeekStart('2026-05-04')).toBe('2026-05-04');
      expect(getWeekStart('2026-05-10')).toBe('2026-05-04');
    });

    it('adds weeks across month and year boundaries', () => {
      expect(addWeeks('2026-01-05', -1)).toBe('2025-12-29');
      expect(addWeeks('2025-12-29', 1)).toBe('2026-01-05');
    });

    it('measures whole-week distance between week starts', () => {
      expect(weekDistanceInWeeks('2026-04-20', '2026-05-04')).toBe(2);
      expect(weekDistanceInWeeks('2026-05-04', '2026-05-04')).toBe(0);
    });

    it('clamps week starts to the current week', () => {
      expect(clampWeekStartToCurrent('2026-05-11', '2026-05-04')).toBe(
        '2026-05-04'
      );
      expect(clampWeekStartToCurrent('2026-04-27', '2026-05-04')).toBe(
        '2026-04-27'
      );
    });

    it('builds a Monday-Sunday week strip from any date in that week', () => {
      expect(buildWeekStripFromStart('2026-05-07').days).toEqual([
        '2026-05-04',
        '2026-05-05',
        '2026-05-06',
        '2026-05-07',
        '2026-05-08',
        '2026-05-09',
        '2026-05-10',
      ]);
    });

    it('builds week strips for every week spanned by available dates', () => {
      expect(
        buildWeekStrips(['2026-05-03', '2026-05-15']).map(
          (week) => week.days[0]
        )
      ).toEqual(['2026-04-27', '2026-05-04', '2026-05-11']);
    });

    it('handles DST-adjacent week math using calendar days', () => {
      expect(getWeekStart('2024-03-10')).toBe('2024-03-04');
      expect(addWeeks('2024-03-04', 1)).toBe('2024-03-11');
    });
  });
});
