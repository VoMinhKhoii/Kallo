import 'server-only';
import { type SQL, sql } from 'drizzle-orm';
import { db } from '@/lib/infra/db/client';
import type { EmailMessage } from '@/lib/infra/email/send';
import {
  type LaunchMissionKind,
  launchPrizeEmail,
  launchWelcomeEmail,
  missionCompleteEmail,
  missionReminderEmail,
  waitlistLaunchEmail,
} from '@/lib/infra/email/templates/launch';
import type { EmailLocale } from '@/lib/infra/email/templates/layout';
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
    }>(sql`
      UPDATE public.launch_participants AS p
      SET prize_email_sent_at = now()
      FROM auth.users AS u
      LEFT JOIN public.user_profiles AS up ON up.user_id = u.id
      WHERE u.id = p.user_id
        AND p.user_id IN (
          SELECT q.user_id FROM public.launch_participants AS q
          WHERE q.prize_granted_at IS NOT NULL AND q.prize_email_sent_at IS NULL
          ORDER BY q.prize_granted_at
          LIMIT ${limit}
          FOR UPDATE SKIP LOCKED
        )
      RETURNING p.user_id, u.email, up.preferred_locale AS locale
    `);
    return claimed.map((row) => ({
      key: row.user_id,
      to: row.email,
      message: launchPrizeEmail(asLocale(row.locale)),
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
  async claim(limit) {
    const claimed = await rows<{
      user_id: string;
      email: string | null;
      locale: string | null;
      lucky_number: number;
    }>(sql`
      UPDATE public.launch_participants AS p
      SET welcome_email_sent_at = now()
      FROM auth.users AS u
      LEFT JOIN public.user_profiles AS up ON up.user_id = u.id
      WHERE u.id = p.user_id
        AND p.user_id IN (
          SELECT q.user_id FROM public.launch_participants AS q
          WHERE q.welcome_email_sent_at IS NULL
          ORDER BY q.enrolled_at
          LIMIT ${limit}
          FOR UPDATE SKIP LOCKED
        )
      RETURNING p.user_id, u.email, up.preferred_locale AS locale, p.lucky_number
    `);
    return claimed.map((row) => ({
      key: row.user_id,
      to: row.email,
      message: launchWelcomeEmail(asLocale(row.locale), {
        luckyNumber: row.lucky_number,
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

function missionEmail(
  name: string,
  column: 'completion_email_sent_at' | 'reminder_email_sent_at',
  due: (now: Date) => SQL,
  render: (locale: EmailLocale, kind: LaunchMissionKind) => EmailMessage
): LaunchEmailKind {
  const columnSql = sql.raw(column);
  return {
    name,
    async claim(limit, now) {
      const claimed = await rows<{
        id: string;
        email: string | null;
        locale: string | null;
        kind: LaunchMissionKind;
      }>(sql`
        UPDATE public.launch_missions AS m
        SET ${columnSql} = now()
        FROM auth.users AS u
        LEFT JOIN public.user_profiles AS up ON up.user_id = u.id
        WHERE u.id = m.user_id
            AND m.id IN (
            SELECT q.id FROM public.launch_missions AS q
            WHERE q.${columnSql} IS NULL AND ${due(now)}
            ORDER BY q.ends_at
            LIMIT ${limit}
            FOR UPDATE SKIP LOCKED
          )
        RETURNING m.id, u.email, up.preferred_locale AS locale, m.kind
      `);
      return claimed.map((row) => ({
        key: row.id,
        to: row.email,
        message: render(asLocale(row.locale), row.kind),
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
  missionCompleteEmail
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
  missionReminderEmail
);

function waitlistLaunch(trialDays: number): LaunchEmailKind {
  return {
    name: 'waitlist_launch',
    async claim(limit) {
      const claimed = await rows<{
        id: string;
        email: string;
        locale: string;
      }>(sql`
        UPDATE public.waitlist_signups AS w
        SET launch_email_sent_at = now()
        WHERE w.id IN (
          SELECT q.id FROM public.waitlist_signups AS q
          WHERE q.confirmed_at IS NOT NULL
            AND q.launch_email_queued_at IS NOT NULL
            AND q.launch_email_sent_at IS NULL
          ORDER BY q.launch_email_queued_at, q.confirmed_at
          LIMIT ${limit}
          FOR UPDATE SKIP LOCKED
        )
        RETURNING w.id, w.email, w.locale
      `);
      return claimed.map((row) => ({
        key: row.id,
        to: row.email,
        message: waitlistLaunchEmail(asLocale(row.locale), { trialDays }),
      }));
    },
    async release(key) {
      await db.execute(sql`
        UPDATE public.waitlist_signups SET launch_email_sent_at = NULL
        WHERE id = ${key}::uuid
      `);
    },
  };
}

export function launchEmailKinds(trialDays: number): LaunchEmailKind[] {
  return [
    prize,
    missionComplete,
    welcome,
    waitlistLaunch(trialDays),
    missionReminder,
  ];
}
