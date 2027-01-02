import 'server-only';
import { and, desc, eq, gte, isNull, or } from 'drizzle-orm';
import { toUtcDayKey } from '@/lib/core/date/day-key';
import type { AppDb } from '@/lib/infra/db/client';
import { bodyWeightLog, userProfiles } from '@/lib/infra/db/schema';

export interface WeighedPerson {
  userId: string;
  joinedAt: Date;
}

export async function findCurrentWeight(
  handle: Pick<AppDb, 'select'>,
  { userId, joinedAt }: WeighedPerson
): Promise<string | null> {
  const [latest] = await handle
    .select({ weightKg: bodyWeightLog.weightKg })
    .from(bodyWeightLog)
    .where(
      and(
        eq(bodyWeightLog.userId, userId),
        or(
          isNull(bodyWeightLog.healthReadingId),
          gte(bodyWeightLog.loggedDate, toUtcDayKey(joinedAt))
        )
      )
    )
    .orderBy(desc(bodyWeightLog.loggedDate), desc(bodyWeightLog.createdAt))
    .limit(1);
  return latest?.weightKg ?? null;
}

export async function saveProfileWeight(
  handle: Pick<AppDb, 'update'>,
  userId: string,
  weightKg: string | null
): Promise<void> {
  await handle
    .update(userProfiles)
    .set({ weightKg, updatedAt: new Date() })
    .where(eq(userProfiles.userId, userId));
}
