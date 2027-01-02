import { randomUUID } from 'node:crypto';
import postgres from 'postgres';
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { loadHealthMeals } from '@/lib/domain/health-sync/meals';
import { recordSteps } from '@/lib/domain/health-sync/steps';
import {
  importWeights,
  loadTypedWeights,
  removeImportedWeights,
} from '@/lib/domain/health-sync/weights';
import { findCurrentWeight } from '@/lib/domain/weight/current-weight';
import { db, encodeDbUrl } from '@/lib/infra/db/client';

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

async function person(weightKg = '70') {
  const userId = randomUUID();
  owners.push(userId);
  await pg()`INSERT INTO auth.users (id, email) VALUES (${userId}, ${`${userId}@example.test`})`;
  await pg()`
    INSERT INTO public.user_profiles (user_id, weight_kg) VALUES (${userId}, ${weightKg})
    ON CONFLICT (user_id) DO UPDATE SET weight_kg = excluded.weight_kg
  `;
  return { userId, typedAt: TYPED };
}

async function typeWeight(userId: string, loggedDate: string, kg: string) {
  await pg()`
    INSERT INTO public.body_weight_log (user_id, logged_date, weight_kg)
    VALUES (${userId}, ${loggedDate}, ${kg})
  `;
}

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

async function profileWeight(userId: string) {
  const [row] =
    await pg()`SELECT weight_kg::text AS kg FROM public.user_profiles WHERE user_id = ${userId}`;
  return Number(row.kg);
}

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
    const owner = await person();
    await typeWeight(owner.userId, '2026-07-02', '71.4');

    const changed = await importWeights(owner, [
      reading('2026-07-01', 72, 'a'),
      reading('2026-07-02', 99, 'b'),
      reading('2026-07-03', 71.1, 'c'),
    ]);

    expect(changed).toBe(2);
    expect(await weightLog(owner.userId)).toEqual([
      ['2026-07-01', '72.00', 'a'],
      ['2026-07-02', '71.40', null],
      ['2026-07-03', '71.10', 'c'],
    ]);
    expect(await profileWeight(owner.userId)).toBe(71.1);
  });

  it('follows a newer or corrected reading, and counts a repeat as no change', async () => {
    const owner = await person();
    const day = '2026-07-01';
    expect(await importWeights(owner, [reading(day, 72.004, 'a')])).toBe(1);
    expect(await importWeights(owner, [reading(day, 72.004, 'a')])).toBe(0);
    expect(await importWeights(owner, [reading(day, 71.8, 'a')])).toBe(1);
    expect(await importWeights(owner, [reading(day, 71.5, 'b', '20:00')])).toBe(
      1
    );
    expect(await importWeights(owner, [reading(day, 73, 'c', '12:00')])).toBe(
      0
    );
    expect(await weightLog(owner.userId)).toEqual([[day, '71.50', 'b']]);
  });

  it('moves a reading whose date was changed on the phone', async () => {
    const owner = await person();
    await importWeights(owner, [
      reading('2026-07-01', 72, 'moves'),
      reading('2026-07-03', 71, 'stays'),
    ]);
    expect(
      await importWeights(owner, [
        reading('2026-07-02', 72, 'moves'),
        reading('2026-07-03', 71, 'stays'),
      ])
    ).toBe(2);
    expect(await weightLog(owner.userId)).toEqual([
      ['2026-07-02', '72.00', 'moves'],
      ['2026-07-03', '71.00', 'stays'],
    ]);
  });

  it('goes back to the typed weight when the reading above it moves away', async () => {
    const owner = await person();
    await typeWeight(owner.userId, '2026-07-01', '70.2');
    await importWeights(owner, [reading('2026-07-03', 80, 'moves')]);
    expect(await profileWeight(owner.userId)).toBe(80);

    await importWeights(owner, [reading('2026-06-30', 80, 'moves')]);
    expect(await profileWeight(owner.userId)).toBe(70.2);
  });

  it('never makes a reading from before the last typed weight the current one', async () => {
    const owner = await person('70');
    await importWeights(owner, [reading('2025-09-01', 80)]);

    await importWeights(owner, [reading('2026-06-15', 79, 'b', '02:59')]);

    expect(await weightLog(owner.userId)).toHaveLength(2);
    expect(await profileWeight(owner.userId)).toBe(70);
    expect(await findCurrentWeight(db, owner)).toBeNull();

    await importWeights(owner, [reading('2026-06-15', 71, 'c', '03:01')]);
    expect(await profileWeight(owner.userId)).toBe(71);
  });

  it('leaves a weight typed in Settings alone when only history arrives', async () => {
    const owner = await person('68');
    await typeWeight(owner.userId, '2026-04-10', '72');
    await importWeights(owner, [reading('2026-03-01', 75)]);
    expect(await profileWeight(owner.userId)).toBe(68);
  });

  it('leaves the profile alone under a newer typed weight', async () => {
    const owner = await person('69.5');
    await typeWeight(owner.userId, '2026-07-10', '69.5');
    await importWeights(owner, [reading('2026-07-05', 75)]);
    expect(await profileWeight(owner.userId)).toBe(69.5);
  });

  it('offers only typed weights for writing back', async () => {
    const owner = await person();
    await typeWeight(owner.userId, '2026-07-02', '71.4');
    await importWeights(owner, [reading('2026-07-01', 72)]);
    expect(
      await loadTypedWeights(owner.userId, {
        from: '2026-07-01',
        to: '2026-07-31',
      })
    ).toEqual([{ loggedDate: '2026-07-02', weightKg: 71.4 }]);
  });
});

describe.skipIf(!local)('removing weights deleted on the phone', () => {
  it('drops this person’s reading and goes back to the weight before it', async () => {
    const owner = await person();
    const stranger = await person();
    await typeWeight(owner.userId, '2026-07-01', '70.2');
    await importWeights(owner, [reading('2026-07-02', 55, 'wrong')]);
    await importWeights(stranger, [reading('2026-07-02', 60, 'wrong')]);
    expect(await profileWeight(owner.userId)).toBe(55);

    expect(await removeImportedWeights(owner, ['wrong', 'unknown'])).toBe(1);
    expect(await weightLog(owner.userId)).toEqual([
      ['2026-07-01', '70.20', null],
    ]);
    expect(await profileWeight(owner.userId)).toBe(70.2);
    expect(await weightLog(stranger.userId)).toHaveLength(1);
  });

  it('never leaves the profile without a weight', async () => {
    const owner = await person('70');
    await importWeights(owner, [reading('2026-07-02', 71, 'only')]);
    expect(await removeImportedWeights(owner, ['only'])).toBe(1);
    expect(await weightLog(owner.userId)).toEqual([]);
    expect(await profileWeight(owner.userId)).toBe(71);
  });

  it('keeps a correction typed in Settings when the wrong reading goes', async () => {
    const owner = await person('70');
    await typeWeight(owner.userId, '2026-04-10', '72');
    await importWeights(owner, [reading('2026-06-20', 55, 'wrong')]);
    await pg()`UPDATE public.user_profiles SET weight_kg = 70 WHERE user_id = ${owner.userId}`;

    const corrected = { ...owner, typedAt: new Date('2026-06-21T00:00:00Z') };
    expect(await removeImportedWeights(corrected, ['wrong'])).toBe(1);
    expect(await profileWeight(owner.userId)).toBe(70);
  });
});

describe.skipIf(!local)('recording steps', () => {
  it('keeps one total per day, the latest one sent', async () => {
    const { userId } = await person();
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
    const { userId } = await person();
    const stranger = await person();
    const id = await meal(userId, '2026-07-01T05:00:00Z');
    await meal(userId, '2026-07-02T00:00:00Z');
    await meal(stranger.userId, '2026-07-01T05:00:00Z');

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
    const { userId } = await person();
    await meal(userId, '2026-07-01T05:00:00Z');
    const [only] = await loadHealthMeals(userId, window);
    expect(only.nutrients).toEqual({ caloriesKcal: 620, proteinG: 31.5 });
  });
});
