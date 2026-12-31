import { randomUUID } from 'node:crypto';
import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import { afterAll, describe, expect, it, vi } from 'vitest';
import { addChatGroupMembers } from '@/lib/actions/chat-groups/membership';
import { encodeDbUrl } from '@/lib/infra/db/client';
import * as schema from '@/lib/infra/db/schema';

vi.mock('next/server', async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  after: vi.fn(),
}));
vi.mock('@/lib/domain/notifications/push', () => ({
  sendNotificationPush: vi.fn(),
  sendChatMessagePush: vi.fn(),
}));
vi.mock('@/lib/domain/billing/billing', () => ({
  getBillingConfig: () => ({ enforcementEnabled: true }),
  checkFeatureAccess: async () => ({ allowed: false, reason: 'not_entitled' }),
}));

const databaseUrl = process.env.DATABASE_URL;
const sql = databaseUrl
  ? postgres(encodeDbUrl(databaseUrl), { max: 4, prepare: false })
  : null;
const created: string[] = [];

function pg() {
  if (!sql) throw new Error('DATABASE_URL required');
  return sql;
}

afterAll(async () => {
  if (!sql) return;
  await sql`DELETE FROM auth.users WHERE id=ANY(${created}::uuid[])`;
  await sql`DELETE FROM public.released_handles WHERE user_id=ANY(${created}::uuid[])`;
  await sql.end({ timeout: 5 });
});

async function account() {
  const id = randomUUID();
  await pg()`INSERT INTO auth.users(id) VALUES(${id})`;
  created.push(id);
  await pg()`INSERT INTO public.public_profiles(user_id,handle) VALUES(${id},${'t' + id.replaceAll('-', '').slice(0, 15)})`;
  return id;
}

async function group(owner: string, other?: string) {
  const id = randomUUID();
  await pg()`INSERT INTO public.chat_groups(id,kind,name,created_by) VALUES(${id},'group','Lunch club',${owner})`;
  await pg()`INSERT INTO public.chat_group_members(group_id,user_id,role) VALUES(${id},${owner},'owner')`;
  if (other)
    await pg()`INSERT INTO public.chat_group_members(group_id,user_id,role) VALUES(${id},${other},'member')`;
  return id;
}

async function connect(a: string, b: string) {
  const [low, high] = [a, b].sort();
  await pg()`INSERT INTO public.friendships(user_low,user_high,status,requested_by,accepted_at) VALUES(${low},${high},'accepted',${a},now())`;
}

describe.skipIf(!databaseUrl)('adding a friend on Free', () => {
  it('one remaining group slot admits exactly one concurrent add and one notification', async () => {
    const db = drizzle(pg(), { schema });
    const [host, actor, friend] = await Promise.all([
      account(),
      account(),
      account(),
    ]);
    await connect(actor, friend);
    await group(host, friend);
    const both = await Promise.all([group(host, actor), group(host, actor)]);
    const add = (groupId: string) =>
      addChatGroupMembers(actor, { groupId, memberUserIds: [friend] }, db);
    const outcomes = await Promise.allSettled(both.map(add));
    expect(outcomes).toEqual(
      expect.arrayContaining([
        { status: 'fulfilled', value: { added: 1 } },
        {
          status: 'rejected',
          reason: expect.objectContaining({
            status: 409,
            code: 'CIRCLE_LIMIT_REACHED',
          }),
        },
      ])
    );
    const memberships =
      await pg()`SELECT group_id FROM public.chat_group_members WHERE user_id=${friend}`;
    expect(memberships).toHaveLength(2);
    const winner = memberships.find((row) => both.includes(row.group_id));
    if (!winner) throw new Error('Neither group received the friend');
    await expect(add(winner.group_id)).resolves.toEqual({ added: 0 });
    expect(
      await pg()`SELECT target_id FROM public.notifications WHERE recipient_id=${friend} AND type='group.added'`
    ).toEqual([{ target_id: winner.group_id }]);
  });

  it('adds nobody when an eligible selection also contains a friend at their limit', async () => {
    const db = drizzle(pg(), { schema });
    const [host, actor, friend, full] = await Promise.all([
      account(),
      account(),
      account(),
      account(),
    ]);
    const groupId = await group(host, actor);
    await connect(actor, friend);
    await connect(actor, full);
    await group(host, full);
    await group(host, full);

    await expect(
      addChatGroupMembers(actor, { groupId, memberUserIds: [friend, full] }, db)
    ).rejects.toMatchObject({
      status: 409,
      code: 'CIRCLE_LIMIT_REACHED',
    });
    expect(
      await pg()`SELECT user_id FROM public.chat_group_members WHERE group_id=${groupId}`
    ).toHaveLength(2);
    expect(
      await pg()`SELECT id FROM public.notifications WHERE target_id=${groupId}`
    ).toHaveLength(0);
  });

  it('rejects a nonmember and a batch with a stranger without adding any rows', async () => {
    const db = drizzle(pg(), { schema });
    const [host, actor, friend, other] = await Promise.all([
      account(),
      account(),
      account(),
      account(),
    ]);
    const groupId = await group(host, actor);
    await connect(actor, friend);
    await connect(other, friend);
    await expect(
      addChatGroupMembers(other, { groupId, memberUserIds: [friend] }, db)
    ).rejects.toMatchObject({ status: 404 });
    await expect(
      addChatGroupMembers(
        actor,
        { groupId, memberUserIds: [friend, other] },
        db
      )
    ).rejects.toMatchObject({ status: 400 });
    expect(
      await pg()`SELECT user_id FROM public.chat_group_members WHERE group_id=${groupId}`
    ).toHaveLength(2);
    expect(
      await pg()`SELECT id FROM public.notifications WHERE target_id=${groupId}`
    ).toHaveLength(0);
  });
});
