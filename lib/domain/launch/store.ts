import 'server-only';
import { type SQL, sql } from 'drizzle-orm';
import { db } from '@/lib/infra/db/client';
import type { LaunchMissionKind } from './mission-kind';

export const MISSION_WINDOW_DAYS = 7;
export const MISSION_REWARD_DAYS = 7;
export const REMINDER_LEAD_HOURS = 48;

export interface LaunchSettings {
  launchStartsAt: Date | null;
  joinEndsAt: Date | null;
  waitlistBonusDays: number;
}

async function rows<T>(statement: SQL): Promise<T[]> {
  return (await db.execute(statement)) as unknown as T[];
}

export async function loadLaunchSettings(): Promise<LaunchSettings | null> {
  const [row] = await rows<{
    launch_starts_at: Date | string | null;
    launch_join_ends_at: Date | string | null;
    waitlist_bonus_days: number;
  }>(sql`
    SELECT launch_starts_at, launch_join_ends_at, waitlist_bonus_days
    FROM public.premium_settings
    WHERE id = 1
  `);
  if (!row) return null;
  return {
    launchStartsAt: row.launch_starts_at
      ? new Date(row.launch_starts_at)
      : null,
    joinEndsAt: row.launch_join_ends_at
      ? new Date(row.launch_join_ends_at)
      : null,
    waitlistBonusDays: row.waitlist_bonus_days,
  };
}

export async function enrollNewParticipants(input: {
  now: Date;
  limit: number;
  joinEndsAt: Date | null;
  waitlistBonusDays: number;
}): Promise<Array<{ userId: string; fromWaitlist: boolean }>> {
  const { now, limit, joinEndsAt, waitlistBonusDays } = input;
  const joinedInTime = joinEndsAt
    ? sql`AND u.email_confirmed_at < ${joinEndsAt.toISOString()}::timestamptz`
    : sql``;
  return db.transaction(async (tx) => {
    const enrolled = (await tx.execute(sql`
    WITH candidates AS (
      SELECT u.id, lower(u.email) AS email
      FROM auth.users AS u
      WHERE u.email IS NOT NULL
        AND u.email_confirmed_at IS NOT NULL
        ${joinedInTime}
        AND u.deleted_at IS NULL
        AND u.is_anonymous IS NOT TRUE
        AND NOT EXISTS (
          SELECT 1 FROM public.launch_participants AS p WHERE p.user_id = u.id
        )
      ORDER BY u.created_at
      LIMIT ${limit}
    ),
    enrolled AS (
      INSERT INTO public.launch_participants (user_id, lucky_number, from_waitlist)
      SELECT
        c.id,
        floor(random() * 999)::int + 1,
        EXISTS (
          SELECT 1 FROM public.waitlist_signups AS w
          WHERE w.email = c.email AND w.confirmed_at IS NOT NULL
        )
      FROM candidates AS c
      ON CONFLICT (user_id) DO NOTHING
      RETURNING user_id, from_waitlist
    ),
    missions AS (
      INSERT INTO public.launch_missions (user_id, kind, starts_at, ends_at)
      SELECT
        e.user_id,
        'log_meals',
        ${now.toISOString()}::timestamptz,
        ${now.toISOString()}::timestamptz + make_interval(days => ${MISSION_WINDOW_DAYS})
      FROM enrolled AS e
      ON CONFLICT (user_id, kind) DO NOTHING
    )
    SELECT user_id, from_waitlist FROM enrolled
  `)) as unknown as Array<{ user_id: string; from_waitlist: boolean }>;
    if (waitlistBonusDays > 0) {
      for (const row of enrolled.filter((r) => r.from_waitlist)) {
        await tx.execute(sql`
        SELECT public.grant_launch_premium(
          ${row.user_id}::uuid,
          ${`waitlist_bonus:${row.user_id}`},
          'waitlist_bonus',
          ${waitlistBonusDays}::int
        )
      `);
      }
    }
    return enrolled.map((row) => ({
      userId: row.user_id,
      fromWaitlist: row.from_waitlist,
    }));
  });
}

export interface PassedMission {
  id: string;
  userId: string;
  kind: LaunchMissionKind;
}

export async function findPassedMissions(now: Date): Promise<PassedMission[]> {
  const at = now.toISOString();
  const passed = await rows<{
    id: string;
    user_id: string;
    kind: LaunchMissionKind;
  }>(sql`
    SELECT m.id, m.user_id, m.kind
    FROM public.launch_missions AS m
    LEFT JOIN public.user_profiles AS p ON p.user_id = m.user_id
    LEFT JOIN pg_catalog.pg_timezone_names AS tz ON tz.name = p.time_zone
    WHERE m.kind = 'log_meals'
      AND m.status = 'pending'
      AND m.starts_at <= ${at}::timestamptz
      AND (
        SELECT count(*)
        FROM (
          SELECT 1
          FROM public.meals AS ml
          WHERE ml.user_id = m.user_id
            AND ml.logged_at >= m.starts_at
            AND ml.logged_at < m.ends_at
            AND ml.logged_at <= ${at}::timestamptz
            AND NOT ml.is_backfilled
          GROUP BY (ml.logged_at AT TIME ZONE coalesce(tz.name, 'UTC'))::date
          HAVING count(*) >= 3
        ) AS full_days
      ) >= 2
    UNION ALL
    SELECT m.id, m.user_id, m.kind
    FROM public.launch_missions AS m
    WHERE m.kind = 'invite_friends'
      AND m.status = 'pending'
      AND m.starts_at <= ${at}::timestamptz
      AND (
        SELECT count(*)
        FROM public.friendships AS f
        WHERE f.requested_by = m.user_id
          AND f.status = 'accepted'
          AND f.accepted_at >= m.starts_at
          AND f.accepted_at < m.ends_at
      ) >= 2
  `);
  return passed.map((row) => ({
    id: row.id,
    userId: row.user_id,
    kind: row.kind,
  }));
}

export async function completeMission(
  mission: PassedMission,
  now: Date
): Promise<boolean> {
  return db.transaction(async (tx) => {
    await tx.execute(sql`
      SELECT 1 FROM public.launch_participants
      WHERE user_id = ${mission.userId}::uuid
      FOR UPDATE
    `);
    const updated = (await tx.execute(sql`
      UPDATE public.launch_missions
      SET status = 'completed', completed_at = ${now.toISOString()}::timestamptz
      WHERE id = ${mission.id}::uuid
        AND status = 'pending'
        AND starts_at <= ${now.toISOString()}::timestamptz
      RETURNING id
    `)) as unknown as Array<{ id: string }>;
    if (updated.length === 0) return false;
    await tx.execute(sql`
      SELECT public.grant_launch_premium(
        ${mission.userId}::uuid,
        ${`launch_mission:${mission.id}`},
        ${`launch_mission_${mission.kind}`},
        ${MISSION_REWARD_DAYS}::int
      )
    `);
    if (mission.kind === 'log_meals') {
      await tx.execute(sql`
        INSERT INTO public.launch_missions (user_id, kind, starts_at, ends_at)
        VALUES (
          ${mission.userId}::uuid,
          'invite_friends',
          ${now.toISOString()}::timestamptz,
          ${now.toISOString()}::timestamptz + make_interval(days => ${MISSION_WINDOW_DAYS})
        )
        ON CONFLICT (user_id, kind) DO NOTHING
      `);
    }
    return true;
  });
}

export async function failExpiredMissions(now: Date): Promise<number> {
  const failed = await rows<{ id: string }>(sql`
    UPDATE public.launch_missions
    SET status = 'failed'
    WHERE status = 'pending' AND ends_at <= ${now.toISOString()}::timestamptz
    RETURNING id
  `);
  return failed.length;
}
