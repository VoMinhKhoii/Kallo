import type { Locale } from '@/i18n/config';
import regions from './regions.json';

export const WEEK_STARTS = [1, 0, 6] as const;
export type WeekStart = (typeof WEEK_STARTS)[number];

export interface Regional {
  language: Locale;
  monthFirst: boolean;
  clock12: boolean;
  weekStart: WeekStart;
}

type Region = Omit<Regional, 'language'>;

function toWeekStart(day: number | null | undefined): WeekStart | undefined {
  return WEEK_STARTS.find((start) => start === day);
}

const NO_COUNTRY: Record<Locale, Region> = {
  en: { monthFirst: true, clock12: true, weekStart: 1 },
  vi: { monthFirst: false, clock12: false, weekStart: 1 },
};

const REGIONS = new Map<string, Region>(
  Object.entries(regions).flatMap(([name, { code, weekStart, ...rest }]) => {
    const region = { ...rest, weekStart: toWeekStart(weekStart) ?? 1 };
    return [
      [name, region],
      [code, region],
    ];
  })
);

export function resolveRegional(
  language: string,
  country?: string | null,
  weekStartsOn?: number | null
): Regional {
  const locale: Locale = language.startsWith('vi') ? 'vi' : 'en';
  const region = (country && REGIONS.get(country)) || NO_COUNTRY[locale];
  return {
    language: locale,
    monthFirst: locale === 'en' && region.monthFirst,
    clock12: region.clock12,
    weekStart: toWeekStart(weekStartsOn) ?? region.weekStart,
  };
}

export function weekStartOverride(
  country: string | null | undefined,
  weekStartsOn: number | null | undefined
): WeekStart | null {
  const chosen = toWeekStart(weekStartsOn);
  if (chosen === undefined) return null;
  return chosen === resolveRegional('en', country).weekStart ? null : chosen;
}

export {
  formatAxisDay,
  formatClock,
  formatDatedDay,
  formatDay,
  formatFullDay,
  formatMonth,
  formatMonthName,
  formatMonthSpan,
  formatRange,
  formatShortDay,
  formatTime,
  formatWeekday,
  formatWeekdayInitial,
} from './dates';
