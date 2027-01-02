import { and, desc, eq, isNull, sql } from 'drizzle-orm';
import type { AppDb } from '@/lib/infra/db/client';
import { bodyWeightLog, userProfiles } from '@/lib/infra/db/schema';

export function typedWeight(weightKg: number) {
  const typed = sql`${String(weightKg)}::numeric(5, 2)`;
  return {
    weightKg: String(weightKg),
    weightTypedAt: sql`CASE WHEN ${userProfiles.weightKg} IS DISTINCT FROM ${typed} THEN now() ELSE ${userProfiles.weightTypedAt} END`,
  };
}

export async function copyNewestTypedLogToProfile(
  handle: Pick<AppDb, 'select' | 'update'>,
  userId: string
): Promise<void> {
  const [newest] = await handle
    .select({
      weightKg: bodyWeightLog.weightKg,
      loggedDate: bodyWeightLog.loggedDate,
    })
    .from(bodyWeightLog)
    .where(
      and(
        eq(bodyWeightLog.userId, userId),
        isNull(bodyWeightLog.healthReadingId)
      )
    )
    .orderBy(desc(bodyWeightLog.loggedDate), desc(bodyWeightLog.createdAt))
    .limit(1);
  await handle
    .update(userProfiles)
    .set({
      weightKg: newest?.weightKg ?? null,
      updatedAt: new Date(),
      ...(newest && {
        weightTypedAt: sql`least(now(), (${newest.loggedDate}::date + 1)::timestamp at time zone 'UTC')`,
      }),
    })
    .where(eq(userProfiles.userId, userId));
}
