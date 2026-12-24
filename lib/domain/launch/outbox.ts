import 'server-only';
import { type SQL, sql } from 'drizzle-orm';
import { isValidTimeZone, zonedClock, zoneName } from '@/lib/core/date/zoned';
import {
  formatDatedDay,
  formatTime,
  resolveRegional,
} from '@/lib/core/regional/regional';
import { db } from '@/lib/infra/db/client';
import type { EmailMessage } from '@/lib/infra/email/send';
import {
  launchPrizeEmail,
  launchWelcomeEmail,
  missionCompleteEmail,
  missionReminderEmail,
} from '@/lib/infra/email/templates/launch';
import { type EmailLocale, greeting } from '@/lib/infra/email/templates/layout';
import type { LaunchMissionKind } from './mission-kind';
import { REMINDER_LEAD_HOURS } from './store';

export interface ClaimedEmail {
  key: string;
  to: string | null;
  message: EmailMessage;
}

export interface LaunchEmailKind {
  name: string;
  claim: (limit: number, now: Date) => Promise<ClaimedEmail[]>;
  release: (key: string) => Promise<void>;
}

function asLocale(value: string | null | undefined): EmailLocale {
  return value === 'vi' ? 'vi' : 'en';
}

function formatDeadline(
  locale: EmailLocale,
  country: string | null,
  date: Date | string,
  zone: string | null
) {
  const timeZone = zone && isValidTimeZone(zone) ? zone : 'UTC';
  const instant = new Date(date);
  const regional = resolveRegional(locale, country);
  const clock = zonedClock(instant, timeZone);
  const wall = new Date(`${clock.date}T00:00:00`);
  wall.setMinutes(clock.minuteOfDay);
  const time = `${formatTime(regional, wall)} ${zoneName(instant, timeZone)}`;
  return `${formatDatedDay(regional, clock.date)}, ${time}`;
}

export function timeLeft(
  locale: EmailLocale,
  endsAt: Date | string,
  now: Date
): string {
  const hours = (new Date(endsAt).getTime() - now.getTime()) / 3_600_000;
  const [count, vi, en] =
    hours >= 24
      ? [Math.round(hours / 24), 'ngày', 'day']
      : [Math.max(1, Math.floor(hours)), 'giờ', 'hour'];
  return locale === 'vi'
    ? `${count} ${vi}`
    : `${count} ${en}${count > 1 ? 's' : ''}`;
}

function salutation(row: {
  locale: string | null;
  display_name: string | null;
}) {
  return greeting(asLocale(row.locale), row.display_name);
}

async function rows<T>(statement: SQL): Promise<T[]> {
  return (await db.execute(statement)) as unknown as T[];
}

const prize: LaunchEmailKind = {
  name: 'prize',
  async claim(limit) {
    const claimed = await rows<{
      user_id: string;
      email: string | null;
      locale: string | null;
      display_name: string | null;
      lucky_number: number;
    }>(sql`
      UPDATE public.launch_participants AS p
      SET prize_email_sent_at = now()
      FROM auth.users AS u
      LEFT JOIN public.user_profiles AS up ON up.user_id = u.id
      LEFT JOIN public.public_profiles AS pp ON pp.user_id = u.id
      WHERE u.id = p.user_id
        AND p.user_id IN (
          SELECT q.user_id FROM public.launch_participants AS q
          WHERE q.prize_granted_at IS NOT NULL AND q.prize_email_sent_at IS NULL
          ORDER BY q.prize_granted_at
          LIMIT ${limit}
          FOR UPDATE SKIP LOCKED
        )
      RETURNING p.user_id, u.email, up.preferred_locale AS locale, pp.display_name, p.lucky_number
    `);
    return claimed.map((row) => ({
      key: row.user_id,
      to: row.email,
      message: launchPrizeEmail(asLocale(row.locale), {
        greeting: salutation(row),
        luckyNumber: row.lucky_number,
      }),
    }));
  },
  async release(key) {
    await db.execute(sql`
      UPDATE public.launch_participants SET prize_email_sent_at = NULL
      WHERE user_id = ${key}::uuid
    `);
  },
};

const welcome: LaunchEmailKind = {
  name: 'welcome',
  async claim(limit, now) {
    const claimed = await rows<{
      user_id: string;
      email: string | null;
      locale: string | null;
      display_name: string | null;
      lucky_number: number;
      missions_open: boolean;
      trial_days: number | null;
    }>(sql`
      UPDATE public.launch_participants AS p
      SET welcome_email_sent_at = now()
      FROM auth.users AS u
      LEFT JOIN public.user_profiles AS up ON up.user_id = u.id
      LEFT JOIN public.public_profiles AS pp ON pp.user_id = u.id
      WHERE u.id = p.user_id
        AND p.user_id IN (
          SELECT q.user_id FROM public.launch_participants AS q
          WHERE q.welcome_email_sent_at IS NULL
          ORDER BY q.enrolled_at
          LIMIT ${limit}
          FOR UPDATE SKIP LOCKED
        )
      RETURNING p.user_id, u.email, up.preferred_locale AS locale, pp.display_name, p.lucky_number,
        EXISTS (SELECT 1 FROM public.launch_missions AS m
         WHERE m.user_id = p.user_id AND m.status = 'pending'
           AND m.ends_at > ${now.toISOString()}::timestamptz) AS missions_open,
        (SELECT round(extract(epoch FROM g.expires_at - g.starts_at) / 86400)::int
         FROM public.entitlement_grants AS g
         WHERE g.user_id = p.user_id AND g.environment = 'production'
           AND g.external_ref = 'welcome:' || p.user_id::text
           AND g.status = 'active'
           AND g.expires_at > ${now.toISOString()}::timestamptz
         LIMIT 1) AS trial_days
    `);
    return claimed.map((row) => ({
      key: row.user_id,
      to: row.email,
      message: launchWelcomeEmail(asLocale(row.locale), {
        luckyNumber: row.lucky_number,
        missionsOpen: row.missions_open,
        greeting: salutation(row),
        trialDays: row.trial_days,
      }),
    }));
  },
  async release(key) {
    await db.execute(sql`
      UPDATE public.launch_participants SET welcome_email_sent_at = NULL
      WHERE user_id = ${key}::uuid
    `);
  },
};

interface MissionRow {
  kind: LaunchMissionKind;
  ends_at: Date | string;
  time_zone: string | null;
  country: string | null;
  other_ends_at: Date | string | null;
}

function missionEmail(
  name: string,
  column: 'completion_email_sent_at' | 'reminder_email_sent_at',
  due: (now: Date) => SQL,
  render: (
    locale: EmailLocale,
    row: MissionRow,
    salutation: string,
    now: Date
  ) => EmailMessage
): LaunchEmailKind {
  const columnSql = sql.raw(column);
  return {
    name,
    async claim(limit, now) {
      const claimed = await rows<
        MissionRow & {
          id: string;
          email: string | null;
          locale: string | null;
          display_name: string | null;
        }
      >(sql`
        UPDATE public.launch_missions AS m
        SET ${columnSql} = now()
        FROM auth.users AS u
        LEFT JOIN public.user_profiles AS up ON up.user_id = u.id
        LEFT JOIN public.public_profiles AS pp ON pp.user_id = u.id
        WHERE u.id = m.user_id
            AND m.id IN (
            SELECT q.id FROM public.launch_missions AS q
            WHERE q.${columnSql} IS NULL AND ${due(now)}
            ORDER BY q.ends_at
            LIMIT ${limit}
            FOR UPDATE SKIP LOCKED
          )
        RETURNING m.id, u.email, up.preferred_locale AS locale, pp.display_name, m.kind, m.ends_at, up.time_zone, up.country_of_residence AS country,
          (SELECT o.ends_at FROM public.launch_missions AS o
           WHERE o.user_id = m.user_id AND o.kind <> m.kind AND o.status = 'pending'
             AND o.ends_at > ${now.toISOString()}::timestamptz) AS other_ends_at
      `);
      return claimed.map((row) => ({
        key: row.id,
        to: row.email,
        message: render(asLocale(row.locale), row, salutation(row), now),
      }));
    },
    async release(key) {
      await db.execute(sql`
        UPDATE public.launch_missions SET ${columnSql} = NULL
        WHERE id = ${key}::uuid
      `);
    },
  };
}

const missionComplete = missionEmail(
  'mission_complete',
  'completion_email_sent_at',
  () => sql`q.status = 'completed'`,
  (locale, row, greetingText) =>
    missionCompleteEmail(locale, row.kind, {
      greeting: greetingText,
      circleDeadline: row.other_ends_at
        ? formatDeadline(locale, row.country, row.other_ends_at, row.time_zone)
        : null,
    })
);

const missionReminder = missionEmail(
  'mission_reminder',
  'reminder_email_sent_at',
  (now) => sql`
    q.status = 'pending'
    AND q.starts_at <= ${now.toISOString()}::timestamptz
    AND q.ends_at > ${now.toISOString()}::timestamptz
    AND q.ends_at <= ${now.toISOString()}::timestamptz + make_interval(hours => ${REMINDER_LEAD_HOURS})
  `,
  (locale, row, greetingText, now) =>
    missionReminderEmail(locale, row.kind, {
      greeting: greetingText,
      deadline: formatDeadline(locale, row.country, row.ends_at, row.time_zone),
      timeLeft: timeLeft(locale, row.ends_at, now),
    })
);

export const LAUNCH_EMAIL_KINDS: LaunchEmailKind[] = [
  prize,
  missionComplete,
  welcome,
  missionReminder,
];
