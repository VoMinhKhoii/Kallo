import { getUtcDayRangeForLocalDate } from '@/lib/core/date/local-day';
import { Errors } from '@/lib/core/errors/catalog';

export function assertDayHasStarted(
  date: string,
  timezoneOffset: number,
  now: Date
): void {
  const { dayStart } = getUtcDayRangeForLocalDate(date, timezoneOffset);
  if (dayStart.getTime() > now.getTime()) {
    throw Errors.validationFailed('Chưa thể ghi bữa ăn cho một ngày chưa tới.');
  }
}
