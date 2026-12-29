import { getUtcDayRangeForLocalDate } from '@/lib/core/date/local-day';
import { Errors } from '@/lib/core/errors/catalog';

export function assertDayHasStarted(
  date: string,
  timezoneOffset: number,
  now: Date
): void {
  const { dayStart } = getUtcDayRangeForLocalDate(date, timezoneOffset);
  if (dayStart.getTime() > now.getTime()) {
    throw Errors.validationFailed(
      "You can't log a meal for a day that hasn't started yet."
    );
  }
}
