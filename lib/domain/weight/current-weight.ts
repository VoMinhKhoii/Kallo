import 'server-only';
import { desc, eq, sql } from 'drizzle-orm';
import { db } from '@/lib/infra/db/client';
import { bodyWeightLog, userProfiles } from '@/lib/infra/db/schema';

export const currentProfileWeight = sql<string | null>`coalesce((
  select reading.weight_kg
  from body_weight_log reading
  where reading.user_id = user_profiles.user_id
    and reading.health_measured_at is not null
    and (
      user_profiles.weight_kg is null
      or reading.health_measured_at > user_profiles.weight_typed_at
    )
  order by reading.health_measured_at desc
  limit 1
), user_profiles.weight_kg)`;

export async function loadProfileWeight(
  userId: string
): Promise<string | null> {
  const [row] = await db
    .select({ weightKg: currentProfileWeight })
    .from(userProfiles)
    .where(eq(userProfiles.userId, userId));
  return row?.weightKg ?? null;
}

export async function loadDashboardWeight(
  userId: string,
  typed: { weightKg: string | null; weightTypedAt: Date }
): Promise<string | null> {
  const [latest] = await db
    .select({
      weightKg: bodyWeightLog.weightKg,
      measuredAt: bodyWeightLog.healthMeasuredAt,
    })
    .from(bodyWeightLog)
    .where(eq(bodyWeightLog.userId, userId))
    .orderBy(desc(bodyWeightLog.loggedDate), desc(bodyWeightLog.createdAt))
    .limit(1);
  const typedSince =
    typed.weightKg !== null &&
    latest?.measuredAt &&
    latest.measuredAt <= typed.weightTypedAt;
  return !latest || typedSince ? typed.weightKg : latest.weightKg;
}
