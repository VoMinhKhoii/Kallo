import 'server-only';
import {
  and,
  asc,
  eq,
  gte,
  inArray,
  isNotNull,
  isNull,
  lt,
  lte,
  ne,
  notInArray,
  or,
  sql,
} from 'drizzle-orm';
import type { WeightReading } from '@/lib/api/contracts/health-sync/health-sync';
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
    const moved = await tx
      .delete(bodyWeightLog)
      .where(
        and(
          eq(bodyWeightLog.userId, person.userId),
          inArray(
            bodyWeightLog.healthReadingId,
            readings.map((reading) => reading.healthReadingId)
          ),
          notInArray(
            sql`(${bodyWeightLog.healthReadingId}, ${bodyWeightLog.loggedDate})`,
            readings.map(
              (reading) =>
                sql`(${reading.healthReadingId}, ${reading.loggedDate}::date)`
            )
          )
        )
      )
      .returning({ loggedDate: bodyWeightLog.loggedDate });

    const saved = await tx
      .insert(bodyWeightLog)
      .values(
        readings.map((reading) => ({
          userId: person.userId,
          loggedDate: reading.loggedDate,
          weightKg: String(reading.weightKg),
          healthReadingId: reading.healthReadingId,
          healthMeasuredAt: new Date(reading.measuredAt),
        }))
      )
      .onConflictDoUpdate({
        target: [bodyWeightLog.userId, bodyWeightLog.loggedDate],
        set: {
          weightKg: sql`excluded.weight_kg`,
          healthReadingId: sql`excluded.health_reading_id`,
          healthMeasuredAt: sql`excluded.health_measured_at`,
        },
        setWhere: and(
          isNotNull(bodyWeightLog.healthReadingId),
          or(
            lt(
              bodyWeightLog.healthMeasuredAt,
              sql`excluded.health_measured_at`
            ),
            and(
              eq(
                bodyWeightLog.healthReadingId,
                sql`excluded.health_reading_id`
              ),
              ne(bodyWeightLog.weightKg, sql`excluded.weight_kg`)
            )
          )
        ),
      })
      .returning({ loggedDate: bodyWeightLog.loggedDate });

    const changed = moved.length + saved.length;
    const current = await findCurrentWeight(tx, person);
    if (changed > 0 && current?.imported) {
      await saveProfileWeight(tx, person.userId, current.weightKg);
    }
    return changed;
  });
}

export async function removeImportedWeights(
  person: WeighedPerson,
  healthReadingIds: string[]
): Promise<number> {
  return db.transaction(async (tx) => {
    const before = await findCurrentWeight(tx, person);
    const removed = await tx
      .delete(bodyWeightLog)
      .where(
        and(
          eq(bodyWeightLog.userId, person.userId),
          inArray(bodyWeightLog.healthReadingId, healthReadingIds)
        )
      )
      .returning({ loggedDate: bodyWeightLog.loggedDate });

    const current = await findCurrentWeight(tx, person);
    if (removed.length > 0 && before?.imported && current) {
      await saveProfileWeight(tx, person.userId, current.weightKg);
    }
    return removed.length;
  });
}
