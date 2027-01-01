import {
  dayKeyToUtcDate,
  shiftDayKey,
  toUtcDayKey,
} from '@/lib/core/date/day-key';

export type View = 'month' | 'ninetyDays';
export const RECENT_DAYS = 90;
export const HISTORY_DAYS = 371;
export const BASELINE_DAYS = 31;

export interface Period {
  first: string;
  last: string;
  pending?: boolean;
}

function endingIn(view: View, date: string): Period {
  if (view === 'ninetyDays') {
    return { first: shiftDayKey(date, 1 - RECENT_DAYS), last: date };
  }

  const first = `${date.slice(0, 7)}-01`;
  const last = dayKeyToUtcDate(first);
  last.setUTCMonth(last.getUTCMonth() + 1, 0);
  return { first, last: toUtcDayKey(last) };
}

export function periodsFor(
  view: View,
  today: string,
  earliest: string | undefined,
  coveredFrom: string,
  archive: 'incomplete' | 'recent' | 'failed' | 'loaded'
) {
  const periods = [endingIn(view, today)];
  while (periods.length < 12) {
    const earlier = endingIn(view, shiftDayKey(periods.at(-1)!.first, -1));
    if (!earliest || earlier.last < earliest || earlier.first < coveredFrom) {
      const nearEdge =
        earliest && earliest < shiftDayKey(coveredFrom, BASELINE_DAYS);
      if (
        archive === 'failed' ||
        (archive === 'recent' && nearEdge && earlier.first < coveredFrom)
      ) {
        periods.push({ ...earlier, pending: true });
      }
      break;
    }
    periods.push(earlier);
  }
  return periods;
}
