import { randomUUID } from 'node:crypto';
import postgres from 'postgres';
import { afterAll, describe, expect, it } from 'vitest';
import {
  completeMission,
  enrollNewParticipants,
  findPassedMissions,
} from '@/lib/domain/launch/store';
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
  await sql`DELETE FROM auth.users WHERE id = ANY(${created}::uuid[])`;
  await sql.end({ timeout: 5 });
});

async function accountActivatedAt(at: string): Promise<string> {
  const userId = randomUUID();
  await pg()`
    INSERT INTO auth.users (id, email, created_at, email_confirmed_at)
    VALUES (${userId}, ${`launch-join-${userId}@example.test`}, '2000-01-01T00:00:00Z', ${at})
  `;
  created.push(userId);
  return userId;
}

describe.skipIf(!databaseUrl)('launch enrollment', () => {
  it('enrolls accounts activated before it, even on a later run, and nobody after it', async () => {
    const inTime = await accountActivatedAt('2000-01-01T23:59:59Z');
    const tooLate = await accountActivatedAt('2000-01-02T00:00:00Z');

    const enrolled = await enrollNewParticipants({
      launchStartsAt: new Date('2000-01-01T00:00:00Z'),
      limit: 500,
      joinEndsAt: new Date('2000-01-02T00:00:00Z'),
      waitlistBonusDays: 0,
    });

    expect(enrolled.map((row) => row.userId)).toEqual([inTime]);
    const participants = await pg()<{ user_id: string }[]>`
      SELECT user_id FROM public.launch_participants
      WHERE user_id = ANY(${[inTime, tooLate]}::uuid[])
    `;
    expect(participants.map((row) => row.user_id)).toEqual([inTime]);
  });

  it('opens both missions for the same 14 days even for a late signup, while the draw can stay open', async () => {
    const late = await accountActivatedAt('2000-01-15T11:59:59Z');
    const after = await accountActivatedAt('2000-01-15T12:00:00Z');
    const launchStartsAt = new Date('2000-01-01T12:00:00Z');
    const enrolled = await enrollNewParticipants({
      launchStartsAt,
      limit: 500,
      joinEndsAt: new Date('2000-01-16T00:00:00Z'),
      waitlistBonusDays: 0,
    });
    expect(enrolled.map((row) => row.userId)).toEqual(
      expect.arrayContaining([late, after])
    );
    const missions = await pg()`
      SELECT user_id, kind, starts_at, ends_at FROM public.launch_missions
      WHERE user_id = ANY(${[late, after]}::uuid[]) ORDER BY kind
    `;
    expect([...missions]).toEqual(
      ['invite_friends', 'log_meals'].map((kind) => ({
        user_id: late,
        kind,
        starts_at: launchStartsAt,
        ends_at: new Date('2000-01-15T12:00:00Z'),
      }))
    );
  });

  it('rewards invites alone, then stacks the meal reward without duplicating either', async () => {
    const user = await accountActivatedAt('1999-01-01T00:00:00Z');
    const launchStartsAt = new Date(Date.now() - 10 * 86_400_000);
    await enrollNewParticipants({
      launchStartsAt,
      limit: 500,
      joinEndsAt: new Date('1999-01-02T00:00:00Z'),
      waitlistBonusDays: 0,
    });
    for (const i of [1, 2]) {
      const friend = await accountActivatedAt(`2000-01-0${i}T00:00:00Z`);
      const [low, high] = [user, friend].sort();
      await pg()`
        INSERT INTO public.friendships (user_low, user_high, requested_by, status)
        VALUES (${low}, ${high}, ${user}, 'accepted')
      `;
    }
    const passed = async () =>
      (await findPassedMissions(new Date())).filter((m) => m.userId === user);
    const reward = async (kind: string) => {
      const results = await passed();
      expect(results.map((m) => m.kind)).toEqual([kind]);
      const [mission] = results;
      if (!mission) throw new Error('missing mission');
      expect(await completeMission(mission, new Date())).toBe(true);
      expect(await completeMission(mission, new Date())).toBe(false);
    };
    const grants = async () => pg()`
      SELECT product_id, starts_at, expires_at FROM public.entitlement_grants
      WHERE user_id = ${user} AND environment = 'production' AND product_id LIKE 'launch_mission_%'
      ORDER BY starts_at
    `;
    await reward('invite_friends');
    expect((await grants()).map((row) => row.product_id)).toEqual([
      'launch_mission_invite_friends',
    ]);
    await pg()`
      INSERT INTO public.meals (user_id, raw_input, logged_at)
      SELECT ${user}, 'eggs', now() - d * interval '1 day'
      FROM generate_series(1, 2) d CROSS JOIN generate_series(1, 3)
    `;
    await reward('log_meals');
    expect(await passed()).toEqual([]);
    const rewards = await grants();
    expect(rewards.map((row) => row.product_id)).toEqual([
      'launch_mission_invite_friends',
      'launch_mission_log_meals',
    ]);
    expect(rewards[1]?.starts_at).toEqual(rewards[0]?.expires_at);
    for (const row of rewards) {
      expect(row.expires_at.getTime() - row.starts_at.getTime()).toBe(
        7 * 86_400_000
      );
    }
  });
});
