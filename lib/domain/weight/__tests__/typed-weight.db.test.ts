import { randomUUID } from 'node:crypto';
import { eq } from 'drizzle-orm';
import postgres from 'postgres';
import { afterAll, describe, expect, it } from 'vitest';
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

describe.skipIf(!local)('a weight typed in the profile', () => {
  it('counts as typed only when the number changes', async () => {
    const before = '2026-01-01T00:00:00.000Z';
    await sql!`INSERT INTO auth.users (id, email) VALUES (${userId}, ${`${userId}@example.test`})`;
    await sql!`
      INSERT INTO public.user_profiles (user_id, weight_kg, weight_typed_at) VALUES (${userId}, 70.5, ${before})
      ON CONFLICT (user_id) DO UPDATE SET weight_kg = 70.5, weight_typed_at = ${before}
    `;

    expect(await saveAndRead(70.5)).toEqual({ kg: 70.5, at: before });

    const changed = await saveAndRead(69);
    expect(changed.kg).toBe(69);
    expect(changed.at > before).toBe(true);
  });
});
