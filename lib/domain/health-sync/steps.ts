import 'server-only';
import { ne, sql } from 'drizzle-orm';
import { db } from '@/lib/infra/db/client';
import { dailySteps } from '@/lib/infra/db/schema';

export async function recordSteps(
  userId: string,
  days: { date: string; steps: number }[]
): Promise<void> {
  await db
    .insert(dailySteps)
    .values(
      days.map((day) => ({ userId, localDate: day.date, steps: day.steps }))
    )
    .onConflictDoUpdate({
      target: [dailySteps.userId, dailySteps.localDate],
      set: { steps: sql`excluded.steps`, updatedAt: new Date() },
      setWhere: ne(dailySteps.steps, sql`excluded.steps`),
    });
}
