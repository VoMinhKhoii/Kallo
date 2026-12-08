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

interface LoggedMeal {
  at: string;
  forPastDay?: boolean;
}

function pg() {
  if (!sql) throw new Error('DATABASE_URL required');
  return sql;
}

afterAll(async () => {
  if (!sql) return;
  await sql`DELETE FROM public.meals WHERE user_id = ANY(${created}::uuid[])`;
  await sql`DELETE FROM public.user_profiles WHERE user_id = ANY(${created}::uuid[])`;
  await sql`DELETE FROM auth.users WHERE id = ANY(${created}::uuid[])`;
  await sql.end({ timeout: 5 });
});

async function passes(meals: LoggedMeal[]): Promise<boolean> {
  const userId = randomUUID();
  created.push(userId);
  await pg()`
    INSERT INTO auth.users (id, email, email_confirmed_at)
    VALUES (${userId}, ${`launch-meals-${userId}@example.test`}, now())
  `;
  await pg()`
    INSERT INTO public.user_profiles (user_id, time_zone)
    VALUES (${userId}, 'Asia/Ho_Chi_Minh')
    ON CONFLICT (user_id) DO UPDATE SET time_zone = EXCLUDED.time_zone
  `;
  await pg()`
    INSERT INTO public.launch_missions (user_id, kind, starts_at, ends_at)
    VALUES (${userId}, 'log_meals', '2000-01-03T19:10:00+07:00', '2000-01-10T19:10:00+07:00')
  `;
  for (const meal of meals) {
    await pg()`
      INSERT INTO public.meals (user_id, raw_input, logged_at, is_backfilled)
      VALUES (${userId}, 'two boiled eggs', ${meal.at}, ${meal.forPastDay ?? false})
    `;
  }
  const passed = await findPassedMissions(
    new Date('2000-01-06T12:00:00+07:00')
  );
  return passed.some((mission) => mission.userId === userId);
}

const on = (day: string, times: string[], forPastDay = false): LoggedMeal[] =>
  times.map((time) => ({ at: `2000-01-${day}T${time}:00+07:00`, forPastDay }));

const THREE = ['08:00', '12:30', '19:30'];

describe.skipIf(!databaseUrl)('the meal mission', () => {
  it('passes with three meals on each of two days', async () => {
    expect(await passes([...on('04', THREE), ...on('05', THREE)])).toBe(true);
  });

  it('counts a meal for the day it was logged for, whenever it was entered', async () => {
    expect(
      await passes([...on('04', THREE, true), ...on('05', THREE, true)])
    ).toBe(true);
  });

  it('counts the whole first day, including meals from before the mission started', async () => {
    expect(await passes([...on('03', THREE), ...on('04', THREE)])).toBe(true);
  });

  it('splits days at midnight in the time zone of the user', async () => {
    const firstDay = on('04', ['08:00', '12:30', '23:59']);
    const secondDay = on('05', ['00:01', '08:00', '12:30']);

    expect(await passes([...firstDay, ...secondDay])).toBe(true);
    expect(await passes([...on('04', ['08:00', '12:30']), ...secondDay])).toBe(
      false
    );
  });

  it('ignores the day before the first day', async () => {
    expect(await passes([...on('02', THREE), ...on('04', THREE)])).toBe(false);
  });
});
