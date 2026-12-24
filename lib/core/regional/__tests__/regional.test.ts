import { describe, expect, it } from 'vitest';
import * as regional from '@/lib/core/regional/regional';
import { COUNTRIES } from '@/lib/domain/onboarding/data/countries';
import regions from '../regions.json';
import { cases, now } from './cases.json';

const today = new Date(`${now}T12:00:00`);

const FORMATS: Record<
  string,
  (r: regional.Regional, args: string[]) => string
> = {
  fullDay: (r, [a]) => regional.formatFullDay(r, a, today),
  day: (r, [a]) => regional.formatDay(r, a, today),
  shortDay: (r, [a]) => regional.formatShortDay(r, a, today),
  axisDay: (r, [a]) => regional.formatAxisDay(r, a),
  datedDay: (r, [a]) => regional.formatDatedDay(r, a),
  month: (r, [a]) => regional.formatMonth(r, a),
  monthName: (r, [a]) =>
    regional.formatMonthName(r, new Date(a).getUTCMonth() + 1),
  monthSpan: (r, [a, b]) => regional.formatMonthSpan(r, a, b),
  range: (r, [a, b]) => regional.formatRange(r, a, b, today),
  weekday: (r, [a]) => regional.formatWeekday(r, a),
  weekdayInitial: (r, [a]) => regional.formatWeekdayInitial(r, a),
  time: (r, [a]) => regional.formatTime(r, new Date(a)),
  weekStart: (r) => String(r.weekStart),
};

describe('regional formats shared with Flutter', () => {
  it.each(cases)('$format $args for $language in $country', (c) => {
    const r = regional.resolveRegional(
      c.language,
      c.country,
      'weekStartsOn' in c ? c.weekStartsOn : null
    );
    expect(FORMATS[c.format](r, c.args)).toBe(c.expected);
  });

  it('covers every country a person can pick', () => {
    expect(Object.keys(regions).sort()).toEqual(
      COUNTRIES.map((country) => country.value).sort()
    );
  });

  it('returns an empty string for a date it cannot read', () => {
    const r = regional.resolveRegional('en');
    expect(regional.formatDay(r, 'nope')).toBe('');
    expect(regional.formatTime(r, new Date('nope'))).toBe('');
  });
});
