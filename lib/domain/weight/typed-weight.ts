import { and, desc, eq, isNull, sql } from 'drizzle-orm';
import { currentProfileWeight } from '@/lib/domain/weight/current-weight';
import type { AppDb } from '@/lib/infra/db/client';
import { bodyWeightLog, userProfiles } from '@/lib/infra/db/schema';

export function typedWeight(weightKg: number) {
  const typed = sql`${String(weightKg)}::numeric(5, 2)`;
  const isNew = sql`(user_profiles.weight_kg is null or ${currentProfileWeight} <> ${typed})`;
  return {
    weightKg: sql`case when ${isNew} then ${typed} else user_profiles.weight_kg end`,
    weightTypedAt: sql`case when ${isNew} then now() else user_profiles.weight_typed_at end`,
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
