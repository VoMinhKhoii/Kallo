import { randomUUID } from 'node:crypto';
import { eq } from 'drizzle-orm';
import postgres from 'postgres';
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { loadHealthMeals } from '@/lib/domain/health-sync/meals';
import { recordSteps } from '@/lib/domain/health-sync/steps';
import {
  importWeights,
  loadTypedWeights,
  removeImportedWeights,
} from '@/lib/domain/health-sync/weights';
import {
  loadDashboardWeight,
  loadProfileWeight,
} from '@/lib/domain/weight/current-weight';
import {
  copyNewestTypedLogToProfile,
  typedWeight,
} from '@/lib/domain/weight/typed-weight';
import { db, encodeDbUrl } from '@/lib/infra/db/client';
import { userProfiles } from '@/lib/infra/db/schema';

const gate = vi.hoisted(() => vi.fn());
vi.mock('@/lib/domain/billing/feature-gate', () => ({
  checkFeatureGate: gate,
}));

const url = process.env.DATABASE_URL;
const local =
  url &&
  ['127.0.0.1', 'localhost'].includes(new URL(encodeDbUrl(url)).hostname);
const sql = local
  ? postgres(encodeDbUrl(url), { max: 1, prepare: false })
  : null;
const owners: string[] = [];
const TYPED = new Date('2026-06-15T03:00:00Z');

function pg() {
  if (!sql) throw new Error('Local database required');
  return sql;
}

async function person(weightKg: number | null = 70) {
  const userId = randomUUID();
  owners.push(userId);
  await pg()`INSERT INTO auth.users (id, email) VALUES (${userId}, ${`${userId}@example.test`})`;
  await pg()`
    INSERT INTO public.user_profiles (user_id, weight_kg, weight_typed_at)
    VALUES (${userId}, ${weightKg}, ${TYPED})
    ON CONFLICT (user_id) DO UPDATE
    SET weight_kg = excluded.weight_kg, weight_typed_at = excluded.weight_typed_at
  `;
  return userId;
}

async function logWeight(userId: string, loggedDate: string, kg: number) {
  await pg()`
    INSERT INTO public.body_weight_log (user_id, logged_date, weight_kg)
    VALUES (${userId}, ${loggedDate}, ${kg})
  `;
  await copyNewestTypedLogToProfile(db, userId);
}

async function shownWeights(userId: string) {
  const [typed] = await db
    .select()
    .from(userProfiles)
    .where(eq(userProfiles.userId, userId));
  const settings = await loadProfileWeight(userId);
  const dashboard = await loadDashboardWeight(userId, typed);
  return { settings: Number(settings), dashboard: Number(dashboard) };
}

const both = (kg: number) => ({ settings: kg, dashboard: kg });

async function weightLog(userId: string) {
  return pg()`
    SELECT logged_date::text AS day, weight_kg::text AS kg, health_reading_id AS reading
    FROM public.body_weight_log WHERE user_id = ${userId} ORDER BY logged_date
  `.then((rows) => rows.map(({ day, kg, reading }) => [day, kg, reading]));
}

const reading = (
  loggedDate: string,
  weightKg: number,
  id = loggedDate,
  time = '07:00'
) => ({
  loggedDate,
  weightKg,
  healthReadingId: id,
  measuredAt: `${loggedDate}T${time}:00.000Z`,
});

afterAll(async () => {
  if (!sql) return;
  await sql`DELETE FROM auth.users WHERE id = ANY(${owners}::uuid[])`;
  await sql.end({ timeout: 5 });
});

beforeEach(() => {
  gate.mockResolvedValue({ locked: false });
});

describe.skipIf(!local)('importing weights', () => {
  it('keeps a typed weight and fills the days around it', async () => {
    const userId = await person();
    await logWeight(userId, '2026-07-02', 71.4);

    const changed = await importWeights(userId, [
      reading('2026-07-01', 72, 'a'),
      reading('2026-07-02', 99, 'b'),
      reading('2026-07-03', 71.1, 'c'),
    ]);

    expect(changed).toBe(2);
    expect(await weightLog(userId)).toEqual([
      ['2026-07-01', '72.00', 'a'],
      ['2026-07-02', '71.40', null],
      ['2026-07-03', '71.10', 'c'],
    ]);
    expect(await shownWeights(userId)).toEqual(both(71.1));
  });

  it('follows a newer or corrected reading, and counts a repeat as no change', async () => {
    const userId = await person();
    const day = '2026-07-01';
    const save = (kg: number, id: string, time?: string) =>
      importWeights(userId, [reading(day, kg, id, time)]);
    expect(await save(72.004, 'a')).toBe(1);
    expect(await save(72.004, 'a')).toBe(0);
    expect(await save(71.8, 'a')).toBe(1);
    expect(await save(71.5, 'b', '20:00')).toBe(1);
    expect(await save(73, 'c', '12:00')).toBe(0);
    expect(await weightLog(userId)).toEqual([[day, '71.50', 'b']]);
  });

  it('moves a reading whose date was changed on the phone', async () => {
    const userId = await person();
    await logWeight(userId, '2026-07-01', 70.2);
    await importWeights(userId, [reading('2026-07-03', 80, 'moves')]);
    expect(await shownWeights(userId)).toEqual(both(80));

    expect(
      await importWeights(userId, [reading('2026-06-30', 80, 'moves')])
    ).toBe(2);
    expect(await weightLog(userId)).toEqual([
      ['2026-06-30', '80.00', 'moves'],
      ['2026-07-01', '70.20', null],
    ]);
    expect(await shownWeights(userId)).toEqual(both(70.2));
  });

  it('shows a reading only once it is newer than the last typed weight', async () => {
    const userId = await person(70);
    await importWeights(userId, [
      reading('2025-09-01', 80),
      reading('2026-06-15', 79, 'b', '02:59'),
    ]);
    expect(await shownWeights(userId)).toEqual(both(70));

    await importWeights(userId, [reading('2026-06-15', 71, 'c', '03:01')]);
    expect(await shownWeights(userId)).toEqual(both(71));
  });

  it('follows a reading whose time was corrected within the day', async () => {
    const userId = await person(70);
    await importWeights(userId, [reading('2026-06-15', 80, 'a', '05:00')]);
    expect(await shownWeights(userId)).toEqual(both(80));

    expect(
      await importWeights(userId, [reading('2026-06-15', 80, 'a', '02:00')])
    ).toBe(1);
    expect(await shownWeights(userId)).toEqual(both(70));
  });

  it('compares a typed day with readings by local day, east and west of UTC', async () => {
    const hanoi = await person();
    await importWeights(hanoi, [
      {
        ...reading('2026-07-03', 72, 'dawn'),
        measuredAt: '2026-07-02T17:30:00.000Z',
      },
    ]);
    await logWeight(hanoi, '2026-07-02', 75);
    expect(await shownWeights(hanoi)).toEqual(both(72));

    const seattle = await person();
    await importWeights(seattle, [
      {
        ...reading('2026-07-01', 72, 'night'),
        measuredAt: '2026-07-02T06:30:00.000Z',
      },
    ]);
    await logWeight(seattle, '2026-07-02', 71);
    expect(await shownWeights(seattle)).toEqual(both(71));
  });

  it('shows the newest reading to someone who never typed a weight', async () => {
    const userId = await person(null);
    await importWeights(userId, [
      reading('2025-09-01', 80),
      reading('2025-10-01', 78),
    ]);
    expect(await shownWeights(userId)).toEqual(both(78));
  });

  it('gives way when the old number is typed again in Settings', async () => {
    const userId = await person(70);
    await importWeights(userId, [reading('2026-06-20', 55, 'wrong')]);
    expect(await shownWeights(userId)).toEqual(both(55));

    await db
      .update(userProfiles)
      .set(typedWeight(70))
      .where(eq(userProfiles.userId, userId));
    expect(await shownWeights(userId)).toEqual(both(70));
  });

  it('offers only typed weights for writing back', async () => {
    const userId = await person();
    await logWeight(userId, '2026-07-02', 71.4);
    await importWeights(userId, [reading('2026-07-01', 72)]);
    expect(
      await loadTypedWeights(userId, { from: '2026-07-01', to: '2026-07-31' })
    ).toEqual([{ loggedDate: '2026-07-02', weightKg: 71.4 }]);
  });
});

describe.skipIf(!local)('removing weights deleted on the phone', () => {
  it('goes back to the logged weight, for this person only', async () => {
    const userId = await person();
    const stranger = await person();
    await logWeight(userId, '2026-07-01', 70.2);
    await importWeights(userId, [reading('2026-07-02', 55, 'wrong')]);
    await importWeights(stranger, [reading('2026-07-02', 60, 'wrong')]);
    expect(await shownWeights(userId)).toEqual(both(55));

    expect(await removeImportedWeights(userId, ['wrong', 'unknown'])).toBe(1);
    expect(await weightLog(userId)).toEqual([['2026-07-01', '70.20', null]]);
    expect(await shownWeights(userId)).toEqual(both(70.2));
    expect(await shownWeights(stranger)).toEqual(both(60));
  });

  it('goes back to the weight from sign-up, past older readings', async () => {
    const userId = await person(70);
    await importWeights(userId, [
      reading('2026-06-10', 71.5, 'older'),
      reading('2026-06-20', 55, 'wrong'),
    ]);
    expect(await shownWeights(userId)).toEqual(both(55));
    await removeImportedWeights(userId, ['wrong']);
    expect(await shownWeights(userId)).toEqual(both(70));
  });
});

describe.skipIf(!local)('recording steps', () => {
  it('keeps one total per day, the latest one sent', async () => {
    const userId = await person();
    await recordSteps(userId, [
      { date: '2026-07-01', steps: 4000 },
      { date: '2026-07-02', steps: 100 },
    ]);
    await recordSteps(userId, [{ date: '2026-07-02', steps: 8200 }]);
    const rows = await pg()`
      SELECT local_date::text AS day, steps FROM public.daily_steps
      WHERE user_id = ${userId} ORDER BY local_date
    `;
    expect(rows.map(({ day, steps }) => [day, steps])).toEqual([
      ['2026-07-01', 4000],
      ['2026-07-02', 8200],
    ]);
  });
});

describe.skipIf(!local)('meals for the health store', () => {
  const window = {
    from: new Date('2026-07-01T00:00:00Z'),
    to: new Date('2026-07-02T00:00:00Z'),
  };

  async function meal(userId: string, loggedAt: string) {
    const [row] = await pg()`
      INSERT INTO public.meals (user_id, raw_input, logged_at, calories_kcal, protein_g, iron_mg)
      VALUES (${userId}, 'bún chả', ${loggedAt}, 620, 31.5, 4.2) RETURNING id
    `;
    return row.id as string;
  }

  it('returns only this person’s meals in the window, and a higher version after an edit', async () => {
    const userId = await person();
    const stranger = await person();
    const id = await meal(userId, '2026-07-01T05:00:00Z');
    await meal(userId, '2026-07-02T00:00:00Z');
    await meal(stranger, '2026-07-01T05:00:00Z');

    const [before, ...others] = await loadHealthMeals(userId, window);
    expect(others).toEqual([]);
    expect(before).toMatchObject({
      id,
      name: 'bún chả',
      loggedAt: '2026-07-01T05:00:00.000Z',
      nutrients: { caloriesKcal: 620, proteinG: 31.5, ironMg: 4.2 },
    });

    await pg()`SELECT pg_sleep(0.01)`;
    await pg()`UPDATE public.meals SET calories_kcal = 500 WHERE id = ${id}`;
    const [after] = await loadHealthMeals(userId, window);
    expect(after.version).toBeGreaterThan(before.version);
    expect(after.nutrients.caloriesKcal).toBe(500);
  });

  it('leaves micronutrients out for a free account', async () => {
    gate.mockResolvedValue({ locked: true, reason: 'not_entitled' });
    const userId = await person();
    await meal(userId, '2026-07-01T05:00:00Z');
    const [only] = await loadHealthMeals(userId, window);
    expect(only.nutrients).toEqual({ caloriesKcal: 620, proteinG: 31.5 });
  });
});
