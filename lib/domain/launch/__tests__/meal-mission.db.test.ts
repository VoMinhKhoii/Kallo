import { randomUUID } from 'node:crypto';
import postgres from 'postgres';
import { afterAll, describe, expect, it } from 'vitest';
import { findPassedMissions } from '@/lib/domain/launch/store';
import { encodeDbUrl } from '@/lib/infra/db/client';

const databaseUrl = process.env.DATABASE_URL;
const sql = databaseUrl
  ? postgres(encodeDbUrl(databaseUrl), { max: 1, prepare: false })
  : null;
const created: string[] = [];

function pg() {
  if (!sql) throw new Error('DATABASE_URL required');
  return sql;
}

afterAll(async () => {
  if (!sql) return;
  await sql`DELETE FROM public.meals WHERE user_id = ANY(${created}::uuid[])`;
  await sql`DELETE FROM auth.users WHERE id = ANY(${created}::uuid[])`;
  await sql.end({ timeout: 5 });
});

async function missionWithMealsAt(times: string[]): Promise<string> {
  const userId = randomUUID();
  created.push(userId);
  await pg()`
    INSERT INTO auth.users (id, email, email_confirmed_at)
    VALUES (${userId}, ${`launch-meals-${userId}@example.test`}, now())
  `;
  await pg()`
    INSERT INTO public.launch_missions (user_id, kind, starts_at, ends_at)
    VALUES (${userId}, 'log_meals', '2000-01-01T00:00:00Z', '2000-01-08T00:00:00Z')
  `;
  for (const at of times) {
    await pg()`
      INSERT INTO public.meals (user_id, raw_input, logged_at)
      VALUES (${userId}, 'two boiled eggs', ${at})
    `;
  }
  return userId;
}

async function passedAt(userId: string, now: string) {
  const passed = await findPassedMissions(new Date(now));
  return passed.some((mission) => mission.userId === userId);
}

describe.skipIf(!databaseUrl)('the meal mission', () => {
  it('does not pass on meals logged for a day that has not come yet', async () => {
    const userId = await missionWithMealsAt([
      '2000-01-01T08:00:00Z',
      '2000-01-01T08:01:00Z',
      '2000-01-01T08:02:00Z',
      '2000-01-02T08:03:00Z',
      '2000-01-02T08:04:00Z',
      '2000-01-02T08:05:00Z',
    ]);

    expect(await passedAt(userId, '2000-01-01T09:00:00Z')).toBe(false);
    expect(await passedAt(userId, '2000-01-02T09:00:00Z')).toBe(true);
  });
});
