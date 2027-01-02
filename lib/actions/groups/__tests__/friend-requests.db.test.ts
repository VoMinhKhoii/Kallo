import { randomUUID } from 'node:crypto';
import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import { afterAll, describe, expect, it, vi } from 'vitest';
import { getChatGroup } from '@/lib/actions/chat-groups/details';
import { acceptInvitation } from '@/lib/actions/invites/invitation';
import { readFriendLink } from '@/lib/actions/invites/links';
import { setMealShareVisibility } from '@/lib/actions/visibility/meal-visibility';
import { canViewShare } from '@/lib/domain/social/shares/share-visibility';
import { encodeDbUrl } from '@/lib/infra/db/client';
import * as schema from '@/lib/infra/db/schema';
import { listCircle } from '../feed';
import { respondToFriendRequest } from '../friend-requests';
import { removeFriend } from '../friendship';
import { getOrCreateMyProfile } from '../profile';
import type { Db } from '../types';

vi.mock('next/server', async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  after: vi.fn(),
}));
vi.mock('@/lib/domain/notifications/push', () => ({
  sendNotificationPush: vi.fn(async () => undefined),
  sendChatMessagePush: vi.fn(async () => undefined),
}));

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
  await getOrCreateMyProfile(id, null, db);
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
const db = (sql ? drizzle(sql, { schema }) : null) as Db;
const send = (actor: string, targetUserId: string, groupId: string) =>
  respondToFriendRequest(actor, { action: 'send', groupId, targetUserId }, db);
const respond = (
  actor: string,
  targetUserId: string,
  friendshipId: string,
  action: 'accept' | 'decline' | 'cancel'
) => respondToFriendRequest(actor, { action, friendshipId, targetUserId }, db);
async function pair() {
  const sender = await account();
  const recipient = await account();
  const groupId = await group(sender, recipient);
  await send(sender, recipient, groupId);
  const [{ friendshipId }] = await listCircle(recipient, db);
  return { sender, recipient, friendshipId, groupId };
}
async function outcome(a: string, b: string) {
  const [low, high] = [a, b].sort();
  const [row] = await pg()`SELECT
  (SELECT count(*)::int FROM public.friendships WHERE user_low=${low} AND user_high=${high} AND accepted_at IS NOT NULL) AS accepted,
  (SELECT count(*)::int FROM public.chat_groups WHERE kind='direct' AND direct_user_low=${low} AND direct_user_high=${high}) AS chats,
  (SELECT count(*)::int FROM public.notifications WHERE recipient_id=${a} AND type='friend.joined') AS notices`;
  return row;
}
describe.skipIf(!databaseUrl)('friend requests from a shared group', () => {
  it('shows both directions without chat or sharing until the recipient agrees', async () => {
    const { sender, recipient, friendshipId, groupId } = await pair();
    await expect(send(sender, recipient, groupId)).resolves.toEqual({
      status: 'pending',
    });
    expect(await listCircle(sender, db)).toMatchObject([
      {
        friendshipId,
        direction: 'outgoing',
        status: 'pending',
        profile: { userId: recipient },
      },
    ]);
    expect(await listCircle(recipient, db)).toMatchObject([
      {
        friendshipId,
        direction: 'incoming',
        status: 'pending',
        profile: { userId: sender },
      },
    ]);
    expect(await outcome(sender, recipient)).toEqual({
      accepted: 0,
      chats: 0,
      notices: 0,
    });
    await expect(send(recipient, sender, groupId)).rejects.toMatchObject({
      status: 409,
    });
    for (const action of ['accept', 'decline'] as const)
      await expect(
        respond(sender, recipient, friendshipId, action)
      ).rejects.toMatchObject({ status: 404 });
    await expect(
      respond(recipient, sender, friendshipId, 'cancel')
    ).rejects.toMatchObject({ status: 404 });
    await expect(
      respond(recipient, sender, friendshipId, 'accept')
    ).resolves.toEqual({ status: 'accepted' });
    expect(await listCircle(recipient, db)).toMatchObject([
      { status: 'accepted', direction: null },
    ]);
    await expect(
      respond(sender, recipient, friendshipId, 'cancel')
    ).rejects.toMatchObject({ status: 404 });
    await expect(send(sender, recipient, groupId)).resolves.toEqual({
      status: 'accepted',
    });
    expect(await outcome(sender, recipient)).toEqual({
      accepted: 1,
      chats: 1,
      notices: 1,
    });
  });
  it('keeps group access separate and starts the friend feed at acceptance', async () => {
    const { sender, recipient, friendshipId, groupId } = await pair();
    const share = async () => {
      const mealId = randomUUID();
      await pg()`INSERT INTO public.meals(id,user_id,raw_input) VALUES(${mealId},${sender},'Rice and tofu')`;
      return (
        await setMealShareVisibility(
          sender,
          { mealId, visibility: 'circle' },
          db
        )
      ).shareId;
    };
    const existing = await share();
    expect(await canViewShare(recipient, existing, db)).toBe(true);
    await pg()`DELETE FROM public.chat_group_members WHERE group_id=${groupId} AND user_id=${recipient}`;
    expect(await canViewShare(recipient, existing, db)).toBe(false);
    const waiting = await share();
    expect(await canViewShare(recipient, waiting, db)).toBe(false);
    await respond(recipient, sender, friendshipId, 'accept');
    expect(await canViewShare(recipient, waiting, db)).toBe(false);
    expect(await canViewShare(recipient, await share(), db)).toBe(true);
  });
  it('cannot accept a withdrawn or superseded request, including as a third party', async () => {
    const { sender, recipient, friendshipId, groupId } = await pair();
    await expect(
      respond(await account(), sender, friendshipId, 'accept')
    ).rejects.toMatchObject({ status: 404 });
    await respond(sender, recipient, friendshipId, 'cancel');
    await expect(
      respond(recipient, sender, friendshipId, 'accept')
    ).rejects.toMatchObject({ status: 404 });
    await send(sender, recipient, groupId);
    await expect(
      respond(recipient, sender, friendshipId, 'accept')
    ).rejects.toMatchObject({ status: 404 });
    const [newRequest] = await listCircle(recipient, db);
    await respond(recipient, sender, newRequest.friendshipId, 'decline');
    expect(await listCircle(sender, db)).toEqual([]);
    expect(await outcome(sender, recipient)).toEqual({
      accepted: 0,
      chats: 0,
      notices: 0,
    });
  });
  it('checks current membership, named group, self, both block directions and prior removals', async () => {
    const a = await account(),
      b = await account(),
      outsider = await account();
    const id = await group(a, b);
    await expect(send(a, a, id)).rejects.toMatchObject({ status: 400 });
    for (const [x, y] of [
      [a, outsider],
      [outsider, a],
    ])
      await expect(send(x, y, id)).rejects.toMatchObject({ status: 404 });
    const directId = await direct(a, outsider);
    await expect(send(a, outsider, directId)).rejects.toMatchObject({
      status: 404,
    });
    await pg()`INSERT INTO public.user_blocks(blocker_id,blocked_id) VALUES(${b},${a})`;
    const row = async (actor: string, userId: string) =>
      (await getChatGroup(actor, { groupId: id }, db)).members.find(
        (m) => m.userId === userId
      );
    expect((await row(b, a))?.blockedByMe).toBe(true);
    expect((await row(a, b))?.blockedByMe).toBe(false);
    for (const [x, y] of [
      [a, b],
      [b, a],
    ])
      await expect(send(x, y, id)).rejects.toMatchObject({ status: 404 });
    await pg()`DELETE FROM public.user_blocks WHERE blocker_id=${b}`;
    await removeFriend(a, { targetUserId: b }, db);
    expect((await row(a, b))?.removedByMe).toBe(true);
    expect((await row(b, a))?.removedByMe).toBe(false);
    for (const [x, y] of [
      [a, b],
      [b, a],
    ])
      await expect(send(x, y, id)).rejects.toMatchObject({ status: 404 });
    expect(await listCircle(b, db)).toEqual([]);
  });
  it('credits the person whose link was accepted over a pending request', async () => {
    const { sender, recipient, friendshipId } = await pair();
    const link = await readFriendLink(recipient, db);
    expect(await acceptInvitation(sender, link.code, db)).toMatchObject({
      status: 'joined',
    });
    const [edge] =
      await pg()`SELECT status, requested_by FROM public.friendships WHERE id=${friendshipId}`;
    expect(edge).toEqual({ status: 'accepted', requested_by: recipient });
  });
  it('serializes simultaneous requests and a cancel racing acceptance', async () => {
    const a = await account(),
      b = await account();
    const id = await group(a, b);
    const attempts = await Promise.allSettled([send(a, b, id), send(b, a, id)]);
    expect(attempts.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    const [sent] = await listCircle(a, db);
    const [sender, recipient] = sent.direction === 'outgoing' ? [a, b] : [b, a];
    const results = await Promise.allSettled([
      respond(sender, recipient, sent.friendshipId, 'cancel'),
      respond(recipient, sender, sent.friendshipId, 'accept'),
    ]);
    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    const count = results[1].status === 'fulfilled' ? 1 : 0;
    expect(await outcome(sender, recipient)).toEqual({
      accepted: count,
      chats: count,
      notices: count,
    });
  });
});
