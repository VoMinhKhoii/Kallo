import { randomUUID } from 'node:crypto';
import postgres from 'postgres';
import { afterAll, describe, expect, it } from 'vitest';
import { completeMission, type PassedMission } from '@/lib/domain/launch/store';
import { encodeDbUrl } from '@/lib/infra/db/client';

const databaseUrl = process.env.DATABASE_URL;
const sql = databaseUrl
  ? postgres(encodeDbUrl(databaseUrl), { max: 4, prepare: false })
  : null;
const created: string[] = [];
const ADMIN = 'admin@kallo.test';

function pg() {
  if (!sql) throw new Error('DATABASE_URL required');
  return sql;
}

afterAll(async () => {
  if (!sql) return;
  await sql`DELETE FROM auth.users WHERE id = ANY(${created}::uuid[])`;
  await sql.end({ timeout: 5 });
});

async function accountWithPassedMission(): Promise<{
  email: string;
  mission: PassedMission;
}> {
  const userId = randomUUID();
  const email = `launch-race-${userId}@example.test`;
  await pg()`
    INSERT INTO auth.users (id, email, email_confirmed_at)
    VALUES (${userId}, ${email}, now())
  `;
  created.push(userId);
  await pg()`
    INSERT INTO public.launch_participants (user_id, lucky_number)
    VALUES (${userId}, 7)
  `;
  const [row] = await pg()<{ id: string }[]>`
    INSERT INTO public.launch_missions (user_id, kind, starts_at, ends_at)
    VALUES (${userId}, 'log_meals', now() - interval '2 days', now() + interval '5 days')
    RETURNING id
  `;
  if (!row) throw new Error('mission insert returned nothing');
  return { email, mission: { id: row.id, userId, kind: 'log_meals' } };
}

async function missionsOf(userId: string) {
  return pg()<{ kind: string; status: string; starts_at: Date }[]>`
    SELECT kind, status, starts_at FROM public.launch_missions
    WHERE user_id = ${userId}
    ORDER BY created_at
  `;
}

async function launchGrants(userId: string) {
  const rows = await pg()<{ product_id: string }[]>`
    SELECT product_id FROM public.entitlement_grants
    WHERE user_id = ${userId}
      AND environment = 'production'
      AND product_id LIKE 'launch\_%'
    ORDER BY starts_at
  `;
  return rows.map((row) => row.product_id);
}

async function waitForLockWaiters(count: number) {
  const deadline = Date.now() + 5000;
  while (Date.now() < deadline) {
    const [row] = await pg()<{ waiting: number }[]>`
      SELECT count(*)::int AS waiting FROM pg_stat_activity
      WHERE wait_event_type = 'Lock'
        AND pid <> pg_backend_pid()
        AND query ILIKE '%launch_p%'
    `;
    if ((row?.waiting ?? 0) >= count) return;
    await new Promise((resolve) => setTimeout(resolve, 25));
  }
  throw new Error(`fewer than ${count} launch statements waited on a lock`);
}

function expectDeferred(
  rows: Awaited<ReturnType<typeof missionsOf>>,
  grants: string[]
) {
  expect(rows.map((row) => [row.kind, row.status])).toEqual([
    ['log_meals', 'pending'],
  ]);
  expect(rows[0]?.starts_at.getTime()).toBeGreaterThan(Date.now());
  expect(grants).toEqual(['launch_prize']);
}

describe.skipIf(!databaseUrl)(
  'the launch prize against a passed mission',
  () => {
    it('completes a passed mission, rewards it and starts Mission 2 when no prize is involved', async () => {
      const { mission } = await accountWithPassedMission();

      expect(await completeMission(mission, new Date())).toBe(true);
      expect(await completeMission(mission, new Date())).toBe(false);

      const rows = await missionsOf(mission.userId);
      expect(rows.map((row) => [row.kind, row.status])).toEqual([
        ['log_meals', 'completed'],
        ['invite_friends', 'pending'],
      ]);
      expect(await launchGrants(mission.userId)).toEqual([
        'launch_mission_log_meals',
      ]);
    });

    it('defers a mission the tick found passed when the prize lands before it completes', async () => {
      const { email, mission } = await accountWithPassedMission();

      const [prize] = await pg()<{ result: string }[]>`
      SELECT public.grant_launch_prize(${email}, ${ADMIN}) AS result
    `;
      const completed = await completeMission(mission, new Date());

      expect(prize?.result).toBe('granted');
      expect(completed).toBe(false);
      expectDeferred(
        await missionsOf(mission.userId),
        await launchGrants(mission.userId)
      );
    });

    it('never deadlocks when the prize and the completion run at the same time', async () => {
      const { email, mission } = await accountWithPassedMission();
      let release = () => {};
      const released = new Promise<void>((resolve) => {
        release = resolve;
      });
      let taken = () => {};
      const lockTaken = new Promise<void>((resolve) => {
        taken = resolve;
      });
      const holder = pg().begin(async (tx) => {
        await tx`
        SELECT pg_advisory_xact_lock(
          hashtextextended(${`launch_premium:${mission.userId}`}, 0)
        )
      `;
        taken();
        await released;
      });
      await lockTaken;

      const prize = pg()<{ result: string }[]>`
      SELECT public.grant_launch_prize(${email}, ${ADMIN}) AS result
    `.then((rows) => rows[0]?.result);
      await waitForLockWaiters(1);
      const completion = completeMission(mission, new Date());
      await waitForLockWaiters(2);
      release();
      await holder;

      const [prizeResult, completed] = await Promise.all([prize, completion]);
      expect(prizeResult).toBe('granted');
      expect(completed).toBe(false);
      expectDeferred(
        await missionsOf(mission.userId),
        await launchGrants(mission.userId)
      );
    });
  }
);
