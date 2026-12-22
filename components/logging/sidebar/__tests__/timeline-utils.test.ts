import { describe, expect, it } from 'vitest';
import {
  addWeeks,
  buildWeekStripFromStart,
  buildWeekStrips,
  clampWeekStartToCurrent,
  dateToDateString,
  formatDayLabel,
  formatMobileChipDate,
  formatTimelineDayLabel,
  formatWeekDateRange,
  getMobileChipRelativeLabel,
  getSelectedMonthKey,
  getSelectedWeekKey,
  getWeekDateRange,
  getWeekStart,
  todayDateString,
  weekDistanceInWeeks,
  weekOfMonth,
} from '../timeline-utils';

describe('timeline-utils', () => {
  describe('dateToDateString', () => {
    it('converts Date to YYYY-MM-DD using local time', () => {
      const date = new Date(2026, 4, 3, 12, 0, 0);
      const result = dateToDateString(date);
      expect(result).toBe('2026-05-03');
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

  describe('formatDayLabel', () => {
    it('includes weekday in the label', () => {
      const label = formatDayLabel('2026-05-03', 'en');
      expect(label).toContain('Sun');
    });
  });

  describe('formatTimelineDayLabel', () => {
    it('formats desktop day labels as weekday, date', () => {
      expect(formatTimelineDayLabel('2026-05-03', 'en')).toBe('Sun, May 3');
    });

    it('is locale-aware', () => {
      const labelEn = formatTimelineDayLabel('2026-05-03', 'en');
      const labelVi = formatTimelineDayLabel('2026-05-03', 'vi');

      expect(labelEn).not.toBe(labelVi);
      expect(labelVi).toContain('3');
    });
  });

  describe('formatMobileChipDate', () => {
    it('formats with weekday, month, and day', () => {
      const label = formatMobileChipDate('2026-05-03', 'en');
      expect(label).toContain('Sun');
      expect(label).toContain('May');
      expect(label).toContain('3');
    });

    it('is locale-aware', () => {
      const labelEn = formatMobileChipDate('2026-05-03', 'en');
      const labelVi = formatMobileChipDate('2026-05-03', 'vi');
      expect(labelEn).not.toBe(labelVi);
    });
  });

  describe('getMobileChipRelativeLabel', () => {
    it('returns today when date matches today', () => {
      const result = getMobileChipRelativeLabel({
        date: '2026-05-03',
        today: '2026-05-03',
        locale: 'en',
      });
      expect(result).toEqual({ kind: 'today' });
    });

    it('returns yesterday when date is 1 day before today', () => {
      const result = getMobileChipRelativeLabel({
        date: '2026-05-02',
        today: '2026-05-03',
        locale: 'en',
      });
      expect(result).toEqual({ kind: 'yesterday' });
    });

    it('returns lastWeekday for dates 2-6 days ago', () => {
      const result = getMobileChipRelativeLabel({
        date: '2026-05-01',
        today: '2026-05-03',
        locale: 'en',
      });
      expect(result.kind).toBe('lastWeekday');
      if (result.kind === 'lastWeekday') {
        expect(result.weekday).toContain('Fri');
      }
    });

    it('returns date for dates older than 6 days', () => {
      const result = getMobileChipRelativeLabel({
        date: '2026-04-26',
        today: '2026-05-03',
        locale: 'en',
      });
      expect(result).toEqual({ kind: 'date' });
    });

    it('returns date for future dates', () => {
      const result = getMobileChipRelativeLabel({
        date: '2026-05-04',
        today: '2026-05-03',
        locale: 'en',
      });
      expect(result).toEqual({ kind: 'date' });
    });
  });

  describe('weekOfMonth', () => {
    it('calculates week 1 for the 1st', () => {
      expect(weekOfMonth('2026-05-01')).toBe(1);
    });
  });

  describe('getSelectedMonthKey', () => {
    it('handles January correctly', () => {
      expect(getSelectedMonthKey('2026-01-15')).toBe('01-2026');
    });
  });

  describe('getSelectedWeekKey', () => {
    it('calculates week correctly for end of month', () => {
      expect(getSelectedWeekKey('2026-05-31')).toBe('05-2026-w5');
    });
  });

  describe('getWeekDateRange', () => {
    it('returns the full Mon–Sun range for a middle week', () => {
      // Week 2 = May 4–10
      expect(getWeekDateRange({ year: 2026, month: 5, weekNumber: 2 })).toEqual(
        {
          start: '2026-05-04',
          end: '2026-05-10',
        }
      );
    });

    it('clamps the final week to the end of the month', () => {
      // Week 5 = May 25–31
      expect(getWeekDateRange({ year: 2026, month: 5, weekNumber: 5 })).toEqual(
        {
          start: '2026-05-25',
          end: '2026-05-31',
        }
      );
    });

    it('handles a month starting on Monday (no partial first week)', () => {
      // June 2026: June 1 = Monday → daysBeforeFirstMonday = 0 → pure 7-day weeks
      // Week 1 = June 1–7
      expect(getWeekDateRange({ year: 2026, month: 6, weekNumber: 1 })).toEqual(
        {
          start: '2026-06-01',
          end: '2026-06-07',
        }
      );
    });
  });

  describe('formatWeekDateRange', () => {
    it('formats a compact week range', () => {
      expect(
        formatWeekDateRange({ start: '2026-05-08', end: '2026-05-14' }, 'en')
      ).toBe('May 8 - May 14');
    });
  });

  describe('week strip navigation helpers', () => {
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
