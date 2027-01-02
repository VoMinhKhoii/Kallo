import { randomUUID } from 'node:crypto';
import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import { afterAll, describe, expect, it } from 'vitest';
import { disbandChatGroup } from '@/lib/actions/chat-groups/disband';
import { requireGroupAccess } from '@/lib/actions/chat-groups/membership';
import { setMealShareVisibility } from '@/lib/actions/visibility/meal-visibility';
import { canViewShare } from '@/lib/domain/social/shares/share-visibility';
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
describe.skipIf(!databaseUrl)('deleting a named group', () => {
  it('only the current owner can close the named group for everyone', async () => {
    const db = drizzle(pg(), { schema });
    const [owner, member, other] = await Promise.all([
      account(),
      account(),
      account(),
    ]);
    const id = await group(owner, member);
    const pair = await direct(owner, member);
    const second = await group(other, owner);
    const mealId = randomUUID();
    await pg()`INSERT INTO public.meals(id,user_id,raw_input) VALUES(${mealId},${member},'Rice and tofu')`;
    const { shareId } = await setMealShareVisibility(
      member,
      { mealId, visibility: 'circle' },
      db
    );
    expect(await canViewShare(owner, shareId, db)).toBe(true);
    await pg()`INSERT INTO public.chat_group_messages(group_id,sender_id,body) VALUES(${id},${member},'Dinner'),(${pair},${member},'Lunch')`;
    for (const [actor, target] of [
      [member, id],
      [other, id],
      [owner, pair],
      [owner, second],
    ]) {
      await expect(disbandChatGroup(actor, target, db)).rejects.toMatchObject({
        status: 404,
      });
    }
    const messageCount = async (groupId: string) =>
      (
        await pg()`SELECT id FROM public.chat_group_messages WHERE group_id=${groupId}`
      ).length;
    expect(await messageCount(id)).toBe(1);
    await expect(disbandChatGroup(owner, id, db)).resolves.toEqual({
      deleted: true,
    });
    expect(await messageCount(id)).toBe(0);
    expect(
      await pg()`SELECT id FROM public.chat_groups WHERE id=${id}`
    ).toHaveLength(0);
    expect(
      await pg()`SELECT id FROM public.chat_group_members WHERE group_id=${id}`
    ).toHaveLength(0);
    expect(await messageCount(pair)).toBe(1);
    expect(await canViewShare(owner, shareId, db)).toBe(true);
    expect(
      await pg()`SELECT raw_input FROM public.meals WHERE id=${mealId} AND user_id=${member}`
    ).toEqual([{ raw_input: 'Rice and tofu' }]);
    await expect(requireGroupAccess(member, pair, db)).resolves.toMatchObject({
      kind: 'direct',
    });
    await expect(requireGroupAccess(owner, second, db)).resolves.toMatchObject({
      role: 'member',
    });
  });
  it('only one of two simultaneous deletes can succeed', async () => {
    const db = drizzle(pg(), { schema });
    const owner = await account();
    const id = await group(owner);
    const results = await Promise.allSettled([
      disbandChatGroup(owner, id, db),
      disbandChatGroup(owner, id, db),
    ]);
    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    expect(results).toContainEqual({
      status: 'rejected',
      reason: expect.objectContaining({ status: 404 }),
    });
  });
});
