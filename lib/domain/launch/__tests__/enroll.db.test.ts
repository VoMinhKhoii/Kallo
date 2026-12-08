import { randomUUID } from 'node:crypto';
import postgres from 'postgres';
import { afterAll, describe, expect, it } from 'vitest';
import { enrollNewParticipants } from '@/lib/domain/launch/store';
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

describe.skipIf(!databaseUrl)('the last join date', () => {
  it('enrolls accounts activated before it, even on a later run, and nobody after it', async () => {
    const inTime = await accountActivatedAt('2000-01-01T23:59:59Z');
    const tooLate = await accountActivatedAt('2000-01-02T00:00:00Z');

    const enrolled = await enrollNewParticipants({
      now: new Date('2000-01-02T00:14:00Z'),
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
});
