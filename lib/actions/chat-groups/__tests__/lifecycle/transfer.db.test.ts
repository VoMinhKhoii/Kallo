import { randomUUID } from 'node:crypto';
import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import { afterAll, describe, expect, it } from 'vitest';
import { getChatGroup } from '@/lib/actions/chat-groups/details';
import {
  leaveChatGroup,
  requireGroupAccess,
} from '@/lib/actions/chat-groups/membership';
import { transferAndLeave } from '@/lib/actions/chat-groups/transfer';
import { loadChatExport } from '@/lib/domain/account-export/chat';
import { encodeDbUrl } from '@/lib/infra/db/client';
import * as schema from '@/lib/infra/db/schema';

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
describe.skipIf(!databaseUrl)('hand over a named group and leave', () => {
  it('preserves the successor’s join boundary and the group after former account deletion', async () => {
    const db = drizzle(pg(), { schema });
    const [owner, member, other] = await Promise.all([
      account(),
      account(),
      account(),
    ]);
    const groupId = await group(owner, member, other);
    await pg()`INSERT INTO public.chat_group_messages(group_id,sender_id,body) VALUES(${groupId},${owner},'First lunch')`;
    const [before] =
      await pg()`SELECT id,joined_at FROM public.chat_group_members WHERE group_id=${groupId} AND user_id=${member}`;
    await expect(
      transferAndLeave(owner, { groupId, newOwnerUserId: member }, db)
    ).resolves.toEqual({ left: true });
    await expect(requireGroupAccess(owner, groupId, db)).rejects.toMatchObject({
      status: 404,
    });
    await expect(
      requireGroupAccess(member, groupId, db)
    ).resolves.toMatchObject({ role: 'owner' });
    const former = await loadChatExport(db, owner);
    expect(former.groups).toHaveLength(0);
    expect(former.messagesSent).toMatchObject([
      { groupId, body: 'First lunch' },
    ]);
    const current = await loadChatExport(db, member);
    expect(current.groups).toMatchObject([
      { id: groupId, createdByMe: true, myRole: 'owner' },
    ]);
    expect(current.groups[0].memberUserIds.sort()).toEqual(
      [member, other].sort()
    );
    expect(current.messagesSent).toHaveLength(0);
    await pg()`DELETE FROM auth.users WHERE id=${owner}`;
    const rows =
      await pg()`SELECT m.id,m.role,m.joined_at,g.created_by FROM public.chat_group_members m JOIN public.chat_groups g ON m.group_id=g.id WHERE g.id=${groupId} AND m.user_id=${member}`;
    expect([...rows]).toEqual([
      { ...before, role: 'owner', created_by: member },
    ]);
    await expect(requireGroupAccess(other, groupId, db)).resolves.toMatchObject(
      { role: 'member' }
    );
  });
  it('rejects self, nonowners, nonmembers, blocked pairs and direct chats without changing roles', async () => {
    const db = drizzle(pg(), { schema });
    const [owner, member, other] = await Promise.all([
      account(),
      account(),
      account(),
    ]);
    const groupId = await group(owner, member);
    const pair = await direct(owner, other);
    for (const [actor, id, target] of [
      [owner, groupId, owner],
      [member, groupId, owner],
      [other, groupId, member],
      [owner, groupId, other],
      [owner, pair, other],
    ]) {
      await expect(
        transferAndLeave(actor, { groupId: id, newOwnerUserId: target }, db)
      ).rejects.toMatchObject({ status: expect.any(Number) });
    }
    await pg()`INSERT INTO public.user_blocks(blocker_id,blocked_id) VALUES(${member},${owner})`;
    await expect(
      transferAndLeave(owner, { groupId, newOwnerUserId: member }, db)
    ).rejects.toMatchObject({ status: 404 });
    await expect(requireGroupAccess(owner, groupId, db)).resolves.toMatchObject(
      { role: 'owner' }
    );
    await expect(
      requireGroupAccess(member, groupId, db)
    ).resolves.toMatchObject({ role: 'member' });
  });
  it('marks only blocks made by the viewer, never a block in the other direction', async () => {
    const db = drizzle(pg(), { schema });
    const [owner, a, b] = await Promise.all([account(), account(), account()]);
    const groupId = await group(owner, a, b);
    await pg()`INSERT INTO public.user_blocks(blocker_id,blocked_id) VALUES(${owner},${a}),(${b},${owner})`;
    const { members } = await getChatGroup(owner, { groupId }, db);
    expect(members.filter((m) => m.blockedByMe).map((m) => m.userId)).toEqual([
      a,
    ]);
    expect(members.find((m) => m.userId === b)?.blockedByMe).toBe(false);
    for (const id of [a, b])
      await expect(
        transferAndLeave(owner, { groupId, newOwnerUserId: id }, db)
      ).rejects.toMatchObject({ status: 404 });
  });
  it('only permits one successor when two confirmations race', async () => {
    const db = drizzle(pg(), { schema });
    const [owner, a, b] = await Promise.all([account(), account(), account()]);
    const groupId = await group(owner, a, b);
    const results = await Promise.allSettled(
      [a, b].map((newOwnerUserId) =>
        transferAndLeave(owner, { groupId, newOwnerUserId }, db)
      )
    );
    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    const rows =
      await pg()`SELECT user_id FROM public.chat_group_members WHERE group_id=${groupId} AND role='owner'`;
    expect(rows).toHaveLength(1);
    expect(rows[0].user_id).toBe(results[0].status === 'fulfilled' ? a : b);
  });
  it('serializes a transfer with the chosen member leaving', async () => {
    const db = drizzle(pg(), { schema });
    const [owner, member, other] = await Promise.all([
      account(),
      account(),
      account(),
    ]);
    const groupId = await group(owner, member, other);
    const results = await Promise.allSettled([
      transferAndLeave(owner, { groupId, newOwnerUserId: member }, db),
      leaveChatGroup(member, groupId, db),
    ]);
    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    const rows =
      await pg()`SELECT user_id FROM public.chat_group_members WHERE group_id=${groupId} AND role='owner'`;
    expect(rows).toHaveLength(1);
    expect(rows[0].user_id).toBe(
      results[0].status === 'fulfilled' ? member : owner
    );
  });
});
