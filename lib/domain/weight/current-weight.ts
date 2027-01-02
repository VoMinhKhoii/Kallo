import 'server-only';
import { desc, eq } from 'drizzle-orm';
import type { AppDb } from '@/lib/infra/db/client';
import { bodyWeightLog, userProfiles } from '@/lib/infra/db/schema';

export interface WeighedPerson {
  userId: string;
  typedAt: Date;
}

export function weighedPerson(
  userId: string,
  profile: { weightTypedAt: Date }
): WeighedPerson {
  return { userId, typedAt: profile.weightTypedAt };
}

export async function findCurrentWeight(
  handle: Pick<AppDb, 'select'>,
  { userId, typedAt }: WeighedPerson
): Promise<{ weightKg: string; imported: boolean } | null> {
  const [latest] = await handle
    .select({
      weightKg: bodyWeightLog.weightKg,
      measuredAt: bodyWeightLog.healthMeasuredAt,
    })
    .from(bodyWeightLog)
    .where(eq(bodyWeightLog.userId, userId))
    .orderBy(desc(bodyWeightLog.loggedDate), desc(bodyWeightLog.createdAt))
    .limit(1);
  if (!latest) return null;
  const { weightKg, measuredAt } = latest;
  if (measuredAt && measuredAt < typedAt) return null;
  return { weightKg, imported: Boolean(measuredAt) };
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
