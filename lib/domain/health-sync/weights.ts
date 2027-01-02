import 'server-only';
import {
  and,
  asc,
  eq,
  gte,
  inArray,
  isNotNull,
  isNull,
  lte,
  ne,
  or,
  sql,
} from 'drizzle-orm';
import type { WeightReading } from '@/lib/api/contracts/health-sync/health-sync';
import { toUtcDayKey } from '@/lib/core/date/day-key';
import type { WeightLogInput } from '@/lib/core/validation/weight';
import {
  findCurrentWeight,
  saveProfileWeight,
  type WeighedPerson,
} from '@/lib/domain/weight/current-weight';
import { db } from '@/lib/infra/db/client';
import { bodyWeightLog } from '@/lib/infra/db/schema';

export async function loadTypedWeights(
  userId: string,
  range: { from: string; to: string }
): Promise<WeightLogInput[]> {
  const rows = await db
    .select({
      loggedDate: bodyWeightLog.loggedDate,
      weightKg: bodyWeightLog.weightKg,
    })
    .from(bodyWeightLog)
    .where(
      and(
        eq(bodyWeightLog.userId, userId),
        isNull(bodyWeightLog.healthReadingId),
        gte(bodyWeightLog.loggedDate, range.from),
        lte(bodyWeightLog.loggedDate, range.to)
      )
    )
    .orderBy(asc(bodyWeightLog.loggedDate));
  return rows.map((row) => ({
    loggedDate: row.loggedDate,
    weightKg: Number(row.weightKg),
  }));
}

export async function importWeights(
  person: WeighedPerson,
  readings: WeightReading[]
): Promise<number> {
  return db.transaction(async (tx) => {
    const changed = await tx
      .insert(bodyWeightLog)
      .values(
        readings.map((reading) => ({
          userId: person.userId,
          loggedDate: reading.loggedDate,
          weightKg: String(reading.weightKg),
          healthReadingId: reading.healthReadingId,
        }))
      )
      .onConflictDoUpdate({
        target: [bodyWeightLog.userId, bodyWeightLog.loggedDate],
        set: {
          weightKg: sql`excluded.weight_kg`,
          healthReadingId: sql`excluded.health_reading_id`,
        },
        setWhere: and(
          isNotNull(bodyWeightLog.healthReadingId),
          or(
            ne(bodyWeightLog.healthReadingId, sql`excluded.health_reading_id`),
            ne(bodyWeightLog.weightKg, sql`excluded.weight_kg`)
          )
        ),
      })
      .returning({ loggedDate: bodyWeightLog.loggedDate });

    const current = changed.length > 0 && (await findCurrentWeight(tx, person));
    if (current) await saveProfileWeight(tx, person.userId, current);
    return changed.length;
  });
}

export async function removeImportedWeights(
  person: WeighedPerson,
  healthReadingIds: string[]
): Promise<number> {
  return db.transaction(async (tx) => {
    const removed = await tx
      .delete(bodyWeightLog)
      .where(
        and(
          eq(bodyWeightLog.userId, person.userId),
          inArray(bodyWeightLog.healthReadingId, healthReadingIds)
        )
      )
      .returning({ loggedDate: bodyWeightLog.loggedDate });

    if (removed.some((row) => row.loggedDate >= toUtcDayKey(person.joinedAt))) {
      await saveProfileWeight(
        tx,
        person.userId,
        await findCurrentWeight(tx, person)
      );
    }
    return removed.length;
  });
}
