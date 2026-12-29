'use server';

import { skipDaySchema } from '@/lib/api/contracts/meals';
import { getUtcDayRangeForLocalDate } from '@/lib/core/date/local-day';
import { skipDay } from '@/lib/domain/meals/day-completion';
import { requireAuthAndProfile } from '@/lib/infra/auth/session';

export async function skipDayAction(input: {
  date: string;
  timezoneOffset: number;
}) {
  const parsed = skipDaySchema.parse(input);
  const { user } = await requireAuthAndProfile();

  const { dayStart, dayEnd } = getUtcDayRangeForLocalDate(
    parsed.date,
    parsed.timezoneOffset
  );
  await skipDay({ userId: user.id, date: parsed.date, dayStart, dayEnd });

  return { success: true };
}
