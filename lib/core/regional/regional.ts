import type { Locale } from '@/i18n/config';
import regions from './regions.json';

export interface Regional {
  language: Locale;
  monthFirst: boolean;
  clock12: boolean;
}

type Region = Omit<Regional, 'language'>;

const NO_COUNTRY: Record<Locale, Region> = {
  en: { monthFirst: true, clock12: true },
  vi: { monthFirst: false, clock12: false },
};

const REGIONS: Record<string, Region | undefined> = regions;

export function resolveRegional(
  language: string,
  country?: string | null
): Regional {
  const locale: Locale = language.startsWith('vi') ? 'vi' : 'en';
  const region = (country && REGIONS[country]) || NO_COUNTRY[locale];
  return {
    language: locale,
    monthFirst: locale === 'en' && region.monthFirst,
    clock12: region.clock12,
  };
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
