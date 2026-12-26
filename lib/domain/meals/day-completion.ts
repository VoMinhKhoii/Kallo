import 'server-only';
import { and, eq, gte, lt } from 'drizzle-orm';
import { Errors } from '@/lib/core/errors/catalog';
import { db } from '@/lib/infra/db/client';
import { dayCompletionMarks, daySkips, meals } from '@/lib/infra/db/schema';

interface DayAnswer {
  userId: string;
  date: string;
  dayStart: Date;
  dayEnd: Date;
  now?: Date;
}

async function hasMeal(input: DayAnswer): Promise<boolean> {
  const [firstMeal] = await db
    .select({ id: meals.id })
    .from(meals)
    .where(
      and(
        eq(meals.userId, input.userId),
        gte(meals.loggedAt, input.dayStart),
        lt(meals.loggedAt, input.dayEnd)
      )
    )
    .limit(1);
  return firstMeal !== undefined;
}

/**
 * Close a day: the user attests it holds everything they ate ("Mình ăn đủ
 * rồi" / "That's everything I ate"). The same row silences that day's
 * reminders and lets the progress views count it at its real calories.
 *
 * Today may be closed (only the 21:00 reminder's "That was everything" offers
 * it; the app's own screens keep it for past days); a day that has not started
 * yet may not — the caller resolves the day's
 * UTC bounds in the user's own clock and this refuses a start still ahead.
 *
 * One-way by product decision: there is no un-mark, so this only ever inserts,
 * and `ON CONFLICT DO NOTHING` makes a double tap or a retried request a no-op.
 */
export async function closeDay(input: DayAnswer): Promise<void> {
  const now = input.now ?? new Date();
  if (input.dayStart.getTime() > now.getTime()) {
    throw Errors.validationFailed('Chưa thể xác nhận một ngày chưa tới.');
  }

  // An empty day is "unlogged", not "under-logged" — attesting to it would put
  // a zero-calorie day into the averages.
  if (!(await hasMeal(input))) {
    throw Errors.validationFailed('Ngày này chưa có bữa ăn nào để xác nhận.');
  }

  await db
    .insert(dayCompletionMarks)
    .values({ userId: input.userId, localDate: input.date })
    .onConflictDoNothing({
      target: [dayCompletionMarks.userId, dayCompletionMarks.localDate],
    });
}

export async function skipDay(input: DayAnswer): Promise<void> {
  const now = input.now ?? new Date();
  if (input.dayEnd.getTime() > now.getTime()) {
    throw Errors.validationFailed('Chỉ bỏ qua được ngày đã kết thúc.');
  }
  if (!(await hasMeal(input))) {
    throw Errors.validationFailed('Ngày này chưa có bữa ăn nào để bỏ qua.');
  }

  await db
    .insert(daySkips)
    .values({ userId: input.userId, localDate: input.date })
    .onConflictDoNothing({ target: [daySkips.userId, daySkips.localDate] });
}
