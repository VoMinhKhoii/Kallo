import { randomUUID } from 'node:crypto';
import { eq } from 'drizzle-orm';
import postgres from 'postgres';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { loadProfileWeight } from '@/lib/domain/weight/current-weight';
import { typedWeight } from '@/lib/domain/weight/typed-weight';
import { db, encodeDbUrl } from '@/lib/infra/db/client';
import { userProfiles } from '@/lib/infra/db/schema';

const url = process.env.DATABASE_URL;
const local =
  url &&
  ['127.0.0.1', 'localhost'].includes(new URL(encodeDbUrl(url)).hostname);
const sql = local
  ? postgres(encodeDbUrl(url), { max: 1, prepare: false })
  : null;
const userId = randomUUID();

afterAll(async () => {
  if (!sql) return;
  await sql`DELETE FROM auth.users WHERE id = ${userId}`;
  await sql.end({ timeout: 5 });
});

async function saveAndRead(weightKg: number) {
  await db
    .update(userProfiles)
    .set(typedWeight(weightKg))
    .where(eq(userProfiles.userId, userId));
  const [row] = await db
    .select({ kg: userProfiles.weightKg, at: userProfiles.weightTypedAt })
    .from(userProfiles)
    .where(eq(userProfiles.userId, userId));
  return { kg: Number(row.kg), at: row.at.toISOString() };
}

const before = '2026-01-01T00:00:00.000Z';

describe.skipIf(!local)('a weight typed in the profile', () => {
  beforeEach(async () => {
    await sql!`INSERT INTO auth.users (id, email) VALUES (${userId}, ${`${userId}@example.test`}) ON CONFLICT (id) DO NOTHING`;
    await sql!`DELETE FROM public.body_weight_log WHERE user_id = ${userId}`;
    await sql!`
      INSERT INTO public.user_profiles (user_id, weight_kg, weight_typed_at) VALUES (${userId}, 70.5, ${before})
      ON CONFLICT (user_id) DO UPDATE SET weight_kg = 70.5, weight_typed_at = ${before}
    `;
  });

  async function weigh(kg: number) {
    await sql!`
      INSERT INTO public.body_weight_log (user_id, logged_date, weight_kg, health_reading_id, health_measured_at)
      VALUES (${userId}, '2026-01-05', ${kg}, 'scale-1', '2026-01-05T07:00:00Z')
    `;
  }

  it('counts as typed only when the number changes', async () => {
    expect(await saveAndRead(70.5)).toEqual({ kg: 70.5, at: before });

    const changed = await saveAndRead(69);
    expect(changed.kg).toBe(69);
    expect(changed.at > before).toBe(true);
  });

  it('replaces a wrong reading when the old number is typed again', async () => {
    await weigh(55);
    expect(Number(await loadProfileWeight(userId))).toBe(55);

    await saveAndRead(70.5);
    expect(Number(await loadProfileWeight(userId))).toBe(70.5);
  });

  it('does not take over a reading that a form sends back', async () => {
    await weigh(55);
    expect(await saveAndRead(55)).toEqual({ kg: 70.5, at: before });
  });

  it('is stored the first time, also when it equals the reading', async () => {
    await weigh(55);
    await sql!`UPDATE public.user_profiles SET weight_kg = NULL WHERE user_id = ${userId}`;
    expect((await saveAndRead(55)).kg).toBe(55);
  });
});
