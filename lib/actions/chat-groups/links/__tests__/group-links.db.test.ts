import { randomUUID } from 'node:crypto';
import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import { afterAll, describe, expect, it, vi } from 'vitest';
import { requireGroupAccess } from '@/lib/actions/chat-groups/membership';
import { setMealShareVisibility } from '@/lib/actions/visibility/meal-visibility';
import { canViewShare } from '@/lib/domain/social/shares/share-visibility';
import { encodeDbUrl } from '@/lib/infra/db/client';
import * as schema from '@/lib/infra/db/schema';
import {
  manageGroupLink,
  previewGroupLink,
  readGroupLink,
  respondToGroupLink,
} from '../links';

const databaseUrl = process.env.DATABASE_URL;
const sql = databaseUrl
  ? postgres(encodeDbUrl(databaseUrl), { max: 4, prepare: false })
  : null;
const users: string[] = [];
function pg() {
  if (!sql) throw new Error('DATABASE_URL required');
  return sql;
}
afterAll(async () => {
  if (!sql) return;
  try {
    if (users.length) {
      await sql`DELETE FROM auth.users WHERE id=ANY(${users}::uuid[])`;
      await sql`DELETE FROM public.released_handles WHERE user_id=ANY(${users}::uuid[])`;
    }
  } finally {
    await sql.end({ timeout: 5 });
  }
});
async function account() {
  const id = randomUUID();
  await pg()`INSERT INTO auth.users(id) VALUES(${id})`;
  users.push(id);
  return id;
}
async function group(owner: string, ...others: string[]) {
  const id = randomUUID();
  await pg()`INSERT INTO public.chat_groups(id,kind,name,created_by) VALUES(${id},'group','Lunch club',${owner})`;
  await pg()`INSERT INTO public.chat_group_members(group_id,user_id,role) VALUES(${id},${owner},'owner')`;
  for (const other of others)
    await pg()`INSERT INTO public.chat_group_members(group_id,user_id,role) VALUES(${id},${other},'member')`;
  return id;
}
async function direct(a: string, b: string) {
  const [low, high] = [a, b].sort();
  const id = randomUUID();
  await pg()`INSERT INTO public.friendships(user_low,user_high,status,requested_by,accepted_at) VALUES(${low},${high},'accepted',${a},now())`;
  await pg()`INSERT INTO public.chat_groups(id,kind,created_by,direct_user_low,direct_user_high) VALUES(${id},'direct',${a},${low},${high})`;
  await pg()`INSERT INTO public.chat_group_members(group_id,user_id,role) VALUES(${id},${a},'owner'),(${id},${b},'member')`;
  return id;
}
vi.mock('next/server', async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  after: vi.fn(),
}));
vi.mock('@/lib/domain/notifications/push', () => ({
  sendNotificationPush: vi.fn(),
  sendChatMessagePush: vi.fn(),
}));

const premium = new Set<string>();
vi.mock('@/lib/domain/billing/billing', () => ({
  getBillingConfig: () => ({ enforcementEnabled: true }),
  checkFeatureAccess: async ({ userId }: { userId: string }) => ({
    allowed: premium.has(userId),
    reason: 'not_entitled',
  }),
}));

async function fixture() {
  const db = drizzle(pg(), { schema });
  const [owner, member, guest] = await Promise.all([
    account(),
    account(),
    account(),
  ]);
  premium.add(owner);
  const groupId = await group(owner, member);
  const link = await manageGroupLink(owner, groupId, { action: 'create' }, db);
  const code = link.link!.code;
  const request = async () => {
    const result = await respondToGroupLink(
      guest,
      code,
      { action: 'request' },
      db
    );
    if (result.status !== 'pending') throw Error('missing request');
    return result.requestId;
  };
  const decide = (
    requestId: string,
    action: 'approve' | 'decline' = 'approve'
  ) => manageGroupLink(owner, groupId, { action, requestId }, db);
  return { owner, member, guest, db, groupId, code, request, decide };
}

describe.skipIf(!databaseUrl)('group link consent', () => {
  it('distinguishes a refusal from a first visit and never decides a stale request twice', async () => {
    const { owner, guest, db, groupId, code, request, decide } =
      await fixture();
    const id = await request();
    await decide(id, 'decline');
    expect(await previewGroupLink(guest, code, db)).toEqual({
      status: 'declined',
      name: 'Lunch club',
    });
    expect((await readGroupLink(owner, groupId, db)).requests).toHaveLength(0);
    await expect(decide(id)).rejects.toMatchObject({ status: 404 });
    await expect(
      respondToGroupLink(guest, code, { action: 'withdraw', requestId: id }, db)
    ).rejects.toMatchObject({ status: 404 });
    const next = await request();
    expect(next).not.toBe(id);
    await expect(decide(id)).rejects.toMatchObject({ status: 404 });
    expect(
      (await readGroupLink(owner, groupId, db)).requests.map((x) => x.requestId)
    ).toEqual([next]);
  });
  it('shows the approved group to its member after expiry and rotation, never to a visitor or ex-member', async () => {
    const { owner, guest, db, groupId, code, request, decide } =
      await fixture();
    await decide(await request());
    const visitor = await account();
    const check = async () => {
      expect(await previewGroupLink(guest, code, db)).toEqual({
        status: 'member',
        name: 'Lunch club',
        groupId,
      });
      await expect(previewGroupLink(visitor, code, db)).rejects.toMatchObject({
        status: 404,
      });
    };
    await pg()`UPDATE public.chat_group_links SET expires_at=now()-interval '1 second' WHERE id=${code}`;
    await check();
    await manageGroupLink(owner, groupId, { action: 'revoke', code }, db);
    await manageGroupLink(owner, groupId, { action: 'create' }, db);
    await check();
    await pg()`DELETE FROM public.chat_group_members WHERE group_id=${groupId} AND user_id=${guest}`;
    await expect(previewGroupLink(guest, code, db)).rejects.toMatchObject({
      status: 404,
    });
  });
  it('reports the applicant’s own two-group limit as a feature lock', async () => {
    const { owner, member, guest, db, groupId, request } = await fixture();
    await group(owner, guest);
    await group(member, guest);
    await expect(request()).rejects.toMatchObject({
      status: 402,
      code: 'feature_locked',
    });
    expect((await readGroupLink(owner, groupId, db)).requests).toHaveLength(0);
  });

  it('shows only a name, creates one pending request and grants access only on approval', async () => {
    const { owner, guest, member, db, groupId, code, request, decide } =
      await fixture();
    const preview = () => previewGroupLink(guest, code, db);
    await expect(preview()).resolves.toEqual({
      name: 'Lunch club',
      status: 'available',
    });
    await expect(readGroupLink(member, groupId, db)).rejects.toMatchObject({
      status: 404,
    });
    expect((await readGroupLink(owner, groupId, db)).requests).toEqual([]);
    expect(
      await pg()`SELECT user_id FROM public.public_profiles WHERE user_id=${guest}`
    ).toHaveLength(0);
    const [first, second] = await Promise.all([request(), request()]);
    expect(first).toBe(second);
    await expect(preview()).resolves.toEqual({
      name: 'Lunch club',
      status: 'pending',
      requestId: first,
    });
    await expect(requireGroupAccess(guest, groupId, db)).rejects.toMatchObject({
      status: 404,
    });
    await expect(
      manageGroupLink(
        member,
        groupId,
        { action: 'approve', requestId: first },
        db
      )
    ).rejects.toMatchObject({ status: 404 });
    await expect(
      respondToGroupLink(
        member,
        code,
        { action: 'withdraw', requestId: first },
        db
      )
    ).resolves.toMatchObject({ status: 'member' });
    const share = async () => {
      const mealId = randomUUID();
      await pg()`INSERT INTO public.meals(id,user_id,raw_input) VALUES(${mealId},${owner},'Rice and tofu')`;
      return (
        await setMealShareVisibility(
          owner,
          { mealId, visibility: 'circle' },
          db
        )
      ).shareId;
    };
    const earlier = await share();
    const two = await Promise.allSettled([decide(first), decide(first)]);
    expect(two.filter((x) => x.status === 'fulfilled')).toHaveLength(1);
    expect(await canViewShare(guest, earlier, db)).toBe(false);
    expect(await canViewShare(guest, await share(), db)).toBe(true);
    expect(await preview()).toEqual({
      name: 'Lunch club',
      status: 'member',
      groupId,
    });
    expect(
      await pg()`SELECT id FROM public.friendships WHERE user_low=${guest} OR user_high=${guest}`
    ).toHaveLength(0);
    expect(
      await pg()`SELECT id FROM public.notifications WHERE recipient_id=${guest} AND type='group.added'`
    ).toHaveLength(1);
    expect((await readGroupLink(owner, groupId, db)).requests).toEqual([]);
  });
  it('targets the exact request across withdrawal, refusal, revocation and reissue', async () => {
    const { owner, guest, db, groupId, code, request, decide } =
      await fixture();
    const first = await request();
    await respondToGroupLink(
      guest,
      code,
      { action: 'withdraw', requestId: first },
      db
    );
    const next = await request();
    await expect(decide(first)).rejects.toMatchObject({ status: 404 });
    await expect(
      respondToGroupLink(
        guest,
        code,
        { action: 'withdraw', requestId: first },
        db
      )
    ).rejects.toMatchObject({ status: 404 });
    await decide(next, 'decline');
    const last = await request();
    await manageGroupLink(owner, groupId, { action: 'revoke', code }, db);
    const fresh = await manageGroupLink(
      owner,
      groupId,
      { action: 'create' },
      db
    );
    expect(fresh.link?.code).not.toBe(code);
    expect(
      (await manageGroupLink(owner, groupId, { action: 'revoke', code }, db))
        .link
    ).toEqual(fresh.link);
    await expect(previewGroupLink(guest, code, db)).rejects.toMatchObject({
      status: 404,
    });
    await expect(decide(last)).rejects.toMatchObject({ status: 404 });
    await expect(requireGroupAccess(guest, groupId, db)).rejects.toMatchObject({
      status: 404,
    });
  });
  it('protects access after a block, another membership path, and owner departure', async () => {
    const { owner, guest, db, groupId, code, request, decide } =
      await fixture();
    const blocked = await request();
    await pg()`INSERT INTO public.user_blocks(blocker_id,blocked_id) VALUES(${guest},${owner})`;
    await expect(previewGroupLink(guest, code, db)).rejects.toMatchObject({
      status: 404,
    });
    expect((await readGroupLink(owner, groupId, db)).requests).toHaveLength(0);
    await pg()`DELETE FROM public.user_blocks WHERE blocker_id=${guest}`;
    await expect(decide(blocked)).rejects.toMatchObject({ status: 404 });
    const other = await request();
    await pg()`INSERT INTO public.chat_group_members(group_id,user_id) VALUES(${groupId},${guest})`;
    await pg()`DELETE FROM public.chat_group_members WHERE group_id=${groupId} AND user_id=${guest}`;
    await expect(decide(other)).rejects.toMatchObject({ status: 404 });
    await request();
    await pg()`DELETE FROM public.chat_group_members WHERE group_id=${groupId} AND user_id=${owner}`;
    expect(
      await pg()`SELECT id FROM public.chat_group_requests WHERE link_id=${code}`
    ).toHaveLength(0);
    await expect(previewGroupLink(guest, code, db)).rejects.toMatchObject({
      status: 404,
    });
  });
  it('rechecks both plans at approval and refuses direct or expired invitations', async () => {
    const { owner, guest, member, db, groupId, code, request, decide } =
      await fixture();
    const pair = await direct(owner, member);
    await expect(
      manageGroupLink(owner, pair, { action: 'create' }, db)
    ).rejects.toMatchObject({ status: 404 });
    const pending = await request();
    premium.delete(owner);
    await expect(decide(pending)).rejects.toMatchObject({ status: 402 });
    premium.add(owner);
    await group(member, guest);
    await group(owner, guest);
    await expect(decide(pending)).rejects.toMatchObject({ status: 409 });
    expect((await readGroupLink(owner, groupId, db)).requests).toHaveLength(1);
    await pg()`UPDATE public.chat_group_links SET expires_at=now()-interval '1 second' WHERE id=${code}`;
    await expect(decide(pending)).rejects.toMatchObject({ status: 404 });
    await expect(previewGroupLink(guest, code, db)).rejects.toMatchObject({
      status: 404,
    });
    expect(await readGroupLink(owner, groupId, db)).toEqual({
      link: null,
      requests: [],
    });
    await expect(requireGroupAccess(guest, groupId, db)).rejects.toMatchObject({
      status: 404,
    });
  });
  it('serializes the last seat, keeps the denied request withdrawable and respects the queue bound', async () => {
    const { owner, guest, db, groupId, code, request, decide } =
      await fixture();
    const other = await account();
    const first = await request();
    const second = await respondToGroupLink(
      other,
      code,
      { action: 'request' },
      db
    );
    if (second.status !== 'pending') throw Error('missing second');
    const ids = Array.from({ length: 48 }, () => randomUUID());
    users.push(...ids);
    await pg()`INSERT INTO auth.users(id) SELECT unnest(${ids}::uuid[])`;
    await pg()`INSERT INTO public.chat_group_requests(link_id,user_id) SELECT ${code},unnest(${ids}::uuid[])`;
    await expect(
      respondToGroupLink(await account(), code, { action: 'request' }, db)
    ).rejects.toMatchObject({ status: 409 });
    await pg()`INSERT INTO public.chat_group_members(group_id,user_id) SELECT ${groupId},unnest(${ids.slice(1)}::uuid[])`;
    const results = await Promise.allSettled([
      decide(first),
      decide(second.requestId),
    ]);
    expect(results.filter((x) => x.status === 'fulfilled')).toHaveLength(1);
    expect(results.find((x) => x.status === 'rejected')).toMatchObject({
      reason: { status: 409 },
    });
    expect(
      await pg()`SELECT user_id FROM public.chat_group_members WHERE group_id=${groupId}`
    ).toHaveLength(50);
    const winner = results[0].status === 'fulfilled' ? guest : other;
    const left = winner === guest ? other : guest;
    const pending = await previewGroupLink(left, code, db);
    if (pending.status !== 'pending') throw Error('lost request');
    await expect(
      respondToGroupLink(
        left,
        code,
        { action: 'withdraw', requestId: pending.requestId },
        db
      )
    ).resolves.toMatchObject({ status: 'available' });
    await expect(
      respondToGroupLink(left, code, { action: 'request' }, db)
    ).rejects.toMatchObject({ status: 409 });
    expect((await readGroupLink(owner, groupId, db)).requests).toHaveLength(0);
    expect(
      await pg()`SELECT id FROM public.notifications WHERE recipient_id=${winner} AND type='group.added'`
    ).toHaveLength(1);
  });
  it('applies either a withdrawal or an approval with exactly the corresponding access and notification', async () => {
    const { guest, db, groupId, code, request, decide } = await fixture();
    const requestId = await request();
    const [decision, response] = await Promise.allSettled([
      decide(requestId),
      respondToGroupLink(guest, code, { action: 'withdraw', requestId }, db),
    ]);
    const approved = decision.status === 'fulfilled';
    expect(response).toMatchObject({
      status: 'fulfilled',
      value: { status: approved ? 'member' : 'available' },
    });
    if (!approved) expect(decision.reason).toMatchObject({ status: 404 });
    expect(
      await pg()`SELECT id FROM public.notifications WHERE recipient_id=${guest} AND type='group.added'`
    ).toHaveLength(approved ? 1 : 0);
    expect(
      await pg()`SELECT user_id FROM public.chat_group_members WHERE group_id=${groupId} AND user_id=${guest}`
    ).toHaveLength(approved ? 1 : 0);
    expect(
      await pg()`SELECT id FROM public.chat_group_requests WHERE link_id=${code}`
    ).toHaveLength(0);
  });
});
