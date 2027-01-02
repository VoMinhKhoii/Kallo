import { randomUUID } from 'node:crypto';
import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import { afterAll, describe, expect, it, vi } from 'vitest';
import { removeChatGroupMember } from '@/lib/actions/chat-groups/membership';
import { removeFriend } from '@/lib/actions/groups/friendship';
import { upsertPublicProfile } from '@/lib/actions/groups/profile';
import { setMealShareVisibility } from '@/lib/actions/visibility/meal-visibility';
import { inviteCodeSchema } from '@/lib/api/contracts/social/invites';
import { canViewShare } from '@/lib/domain/social/shares/share-visibility';
import { encodeDbUrl } from '@/lib/infra/db/client';
import * as schema from '@/lib/infra/db/schema';
import { acceptInvitation, previewInvitation } from '../invitation';
import { manageGroupLink, readFriendLink, readGroupLink } from '../links';
import { resolveFriendInviter } from '../resolve';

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

async function account(name: string | null = null) {
  const id = randomUUID();
  await pg()`INSERT INTO auth.users(id) VALUES(${id})`;
  users.push(id);
  const handle = `t${id.slice(0, 12).replaceAll('-', '')}`;
  await pg()`INSERT INTO public.public_profiles(user_id,handle,display_name) VALUES(${id},${handle},${name})`;
  return { id, handle };
}

async function group(owner: string, ...others: string[]) {
  const id = randomUUID();
  await pg()`INSERT INTO public.chat_groups(id,kind,name,created_by) VALUES(${id},'group','Lunch club',${owner})`;
  await pg()`INSERT INTO public.chat_group_members(group_id,user_id,role) VALUES(${id},${owner},'owner')`;
  for (const other of others)
    await pg()`INSERT INTO public.chat_group_members(group_id,user_id,role) VALUES(${id},${other},'member')`;
  return id;
}

const expire = (code: string) =>
  pg()`UPDATE public.invite_links SET expires_at=now()-interval '1 second' WHERE code=${code}`;
const block = (blocker: string, blocked: string) =>
  pg()`INSERT INTO public.user_blocks(blocker_id,blocked_id) VALUES(${blocker},${blocked})`;
const gone = { status: 404 };

async function groupFixture() {
  const db = drizzle(pg(), { schema });
  const [owner, member, guest] = await Promise.all([
    account('Alex'),
    account(),
    account(),
  ]);
  premium.add(owner.id);
  const groupId = await group(owner.id, member.id);
  const create = async () => {
    const { link } = await manageGroupLink(
      owner.id,
      groupId,
      { action: 'create' },
      db
    );
    if (!link) throw Error('missing link');
    return link.code;
  };
  return {
    db,
    owner: owner.id,
    member: member.id,
    guest: guest.id,
    groupId,
    create,
    code: await create(),
  };
}

describe.skipIf(!databaseUrl)('group invitation link', () => {
  it('adds a person in one tap, tells the owner and shows only meals shared afterwards', async () => {
    const { db, owner, guest, groupId, code } = await groupFixture();
    const share = async () => {
      const mealId = randomUUID();
      await pg()`INSERT INTO public.meals(id,user_id,raw_input) VALUES(${mealId},${owner},'Rice and tofu')`;
      const shared = await setMealShareVisibility(
        owner,
        { mealId, visibility: 'circle' },
        db
      );
      return shared.shareId;
    };
    const earlier = await share();
    const invitation = { kind: 'group', from: 'Alex', name: 'Lunch club' };
    for (const viewer of [null, guest])
      expect(await previewInvitation(code, viewer, db)).toEqual({
        ...invitation,
        status: 'open',
        groupId: null,
      });

    const joined = { ...invitation, status: 'joined', groupId };
    expect(
      await Promise.all([
        acceptInvitation(guest, code, db),
        acceptInvitation(guest, code.toUpperCase(), db),
      ])
    ).toEqual([joined, joined]);
    expect(await previewInvitation(code, guest, db)).toEqual(joined);

    expect(await canViewShare(guest, earlier, db)).toBe(false);
    expect(await canViewShare(guest, await share(), db)).toBe(true);
    expect(
      await pg()`SELECT id FROM public.friendships WHERE user_low=${guest} OR user_high=${guest}`
    ).toHaveLength(0);
    expect(
      await pg()`SELECT recipient_id, target_id, data FROM public.notifications WHERE type='group.joined' AND target_id=${groupId}`
    ).toMatchObject([
      {
        recipient_id: owner,
        target_id: groupId,
        data: { groupName: 'Lunch club' },
      },
    ]);
  });

  it('keeps one link per group, reuses it while live and replaces it after seven days', async () => {
    const { db, owner, member, guest, groupId, code, create } =
      await groupFixture();
    expect(inviteCodeSchema.safeParse(code).success).toBe(true);
    expect(await create()).toBe(code);
    const [row] =
      await pg()`SELECT expires_at - now() > interval '6 days 23 hours' AND expires_at - now() <= interval '7 days' AS week FROM public.invite_links WHERE code=${code}`;
    expect(row.week).toBe(true);

    await acceptInvitation(member, code, db);
    await expire(code);
    expect(await previewInvitation(code, guest, db)).toBeNull();
    expect(await previewInvitation(code, null, db)).toBeNull();
    expect(await previewInvitation(code, member, db)).toMatchObject({
      status: 'joined',
    });
    await expect(acceptInvitation(guest, code, db)).rejects.toMatchObject(gone);
    expect(await readGroupLink(owner, groupId, db)).toEqual({ link: null });

    const next = await create();
    expect(next).not.toBe(code);
    expect(await previewInvitation(code, member, db)).toBeNull();
  });

  it('lets only the owner manage it and a downgraded owner still disable it', async () => {
    const { db, owner, member, guest, groupId, code, create } =
      await groupFixture();
    for (const other of [member, guest]) {
      await expect(readGroupLink(other, groupId, db)).rejects.toMatchObject(
        gone
      );
      await expect(
        manageGroupLink(other, groupId, { action: 'disable', code }, db)
      ).rejects.toMatchObject(gone);
    }
    premium.delete(owner);
    await expect(create()).rejects.toMatchObject({ status: 402 });
    expect(
      await manageGroupLink(owner, groupId, { action: 'disable', code }, db)
    ).toEqual({ link: null });
    expect(await previewInvitation(code, guest, db)).toBeNull();
    await expect(acceptInvitation(guest, code, db)).rejects.toMatchObject(gone);

    premium.add(owner);
    const next = await create();
    await manageGroupLink(owner, groupId, { action: 'disable', code }, db);
    expect(await previewInvitation(next, guest, db)).toMatchObject({
      status: 'open',
    });
    await pg()`DELETE FROM public.chat_group_members WHERE group_id=${groupId} AND user_id=${owner}`;
    expect(await previewInvitation(next, guest, db)).toBeNull();
  });

  it('stops working when the owner removes someone, until a new one is made', async () => {
    const { db, owner, member, guest, groupId, code, create } =
      await groupFixture();
    await acceptInvitation(guest, code, db);
    await expect(
      removeChatGroupMember(member, { groupId, memberUserId: guest }, db)
    ).rejects.toMatchObject({ status: 400 });
    expect(await readGroupLink(owner, groupId, db)).toMatchObject({
      link: { code },
    });

    await removeChatGroupMember(owner, { groupId, memberUserId: guest }, db);
    for (const viewer of [guest, member, null])
      expect(await previewInvitation(code, viewer, db)).toBeNull();
    await expect(acceptInvitation(guest, code, db)).rejects.toMatchObject(gone);
    expect(await readGroupLink(owner, groupId, db)).toEqual({ link: null });

    const next = await create();
    expect(next).not.toBe(code);
    const other = await account();
    expect(await acceptInvitation(other.id, next, db)).toMatchObject({
      status: 'joined',
    });
  });

  it('never turns a disabled code into a friend invitation from whoever took it as a username', async () => {
    const { db, owner, member, guest, groupId, code } = await groupFixture();
    await manageGroupLink(owner, groupId, { action: 'disable', code }, db);
    const [claim] = await Promise.allSettled([
      upsertPublicProfile(member, { handle: code }, db),
    ]);
    expect(await previewInvitation(code, guest, db)).toBeNull();
    await expect(acceptInvitation(guest, code, db)).rejects.toMatchObject(gone);
    expect(claim).toMatchObject({ reason: { status: 400 } });
  });

  it('leaves someone who already has such a username free to edit their name', async () => {
    const db = drizzle(pg(), { schema });
    const { id } = await account();
    const handle = randomUUID()
      .replace(/[^2-9bcdf]/g, '')
      .padEnd(10, 'z')
      .slice(0, 10);
    await pg()`UPDATE public.public_profiles SET handle=${handle} WHERE user_id=${id}`;
    expect(
      await upsertPublicProfile(id, { handle, displayName: 'Mai' }, db)
    ).toMatchObject({ handle, displayName: 'Mai' });
    expect(await resolveFriendInviter(handle, db)).toMatchObject({
      userId: id,
    });
  });

  it('answers a blocked pair exactly like an unknown link', async () => {
    const { db, owner, guest, code } = await groupFixture();
    const other = await account();
    await block(guest, owner);
    await block(owner, other.id);
    const unknown = await acceptInvitation(guest, '2222222222', db).catch(
      (error) => ({ ...error, message: error.message })
    );
    for (const viewer of [guest, other.id]) {
      expect(await previewInvitation(code, viewer, db)).toBeNull();
      expect(
        await acceptInvitation(viewer, code, db).catch((error) => ({
          ...error,
          message: error.message,
        }))
      ).toEqual(unknown);
    }
  });

  it('stops at the joining person’s own group limit', async () => {
    const { db, owner, member, guest, code } = await groupFixture();
    await group(owner, guest);
    await group(member, guest);
    await expect(acceptInvitation(guest, code, db)).rejects.toMatchObject({
      status: 402,
      code: 'feature_locked',
    });
    premium.add(guest);
    expect(await acceptInvitation(guest, code, db)).toMatchObject({
      status: 'joined',
    });
  });

  it('gives the fiftieth seat to one person and then reads as full', async () => {
    const { db, guest, groupId, code } = await groupFixture();
    const other = await account();
    const ids = Array.from({ length: 47 }, () => randomUUID());
    users.push(...ids);
    await pg()`INSERT INTO auth.users(id) SELECT unnest(${ids}::uuid[])`;
    await pg()`INSERT INTO public.chat_group_members(group_id,user_id) SELECT ${groupId},unnest(${ids}::uuid[])`;
    const results = await Promise.allSettled([
      acceptInvitation(guest, code, db),
      acceptInvitation(other.id, code, db),
    ]);
    expect(results.map((result) => result.status).sort()).toEqual([
      'fulfilled',
      'rejected',
    ]);
    expect(
      results.find((result) => result.status === 'rejected')
    ).toMatchObject({ reason: { status: 409 } });
    expect(await previewInvitation(code, null, db)).toMatchObject({
      status: 'full',
      groupId: null,
    });
  });
});

describe.skipIf(!databaseUrl)('friend link', () => {
  it('is random, reused while live, works for many people and is replaced after it expires', async () => {
    const db = drizzle(pg(), { schema });
    const [owner, first, second, late] = await Promise.all([
      account('Alex'),
      account(),
      account(),
      account(),
    ]);
    const [one, two] = await Promise.all([
      readFriendLink(owner.id, db),
      readFriendLink(owner.id, db),
    ]);
    expect(one).toEqual(two);
    expect(one.code).not.toContain(owner.handle);

    expect(await previewInvitation(one.code, null, db)).toEqual({
      kind: 'friend',
      status: 'open',
      from: 'Alex',
    });
    expect(await previewInvitation(one.code, owner.id, db)).toMatchObject({
      status: 'own',
    });
    for (const friend of [first, second]) {
      expect(await acceptInvitation(friend.id, one.code, db)).toEqual({
        kind: 'friend',
        status: 'joined',
        from: 'Alex',
      });
      expect(await previewInvitation(one.code, friend.id, db)).toMatchObject({
        status: 'joined',
      });
    }

    await expire(one.code);
    expect(await previewInvitation(one.code, null, db)).toBeNull();
    expect(await previewInvitation(one.code, first.id, db)).toMatchObject({
      status: 'joined',
    });
    expect(await resolveFriendInviter(one.code, db)).toBeNull();
    await expect(acceptInvitation(late.id, one.code, db)).rejects.toMatchObject(
      gone
    );
    const next = await readFriendLink(owner.id, db);
    expect(next.code).not.toBe(one.code);
    expect(await resolveFriendInviter(next.code, db)).toMatchObject({
      userId: owner.id,
    });
  });

  it('refuses someone its owner blocked or removed, through the code and the username', async () => {
    const db = drizzle(pg(), { schema });
    const [owner, removed, blocked] = await Promise.all([
      account(),
      account(),
      account(),
    ]);
    const { code } = await readFriendLink(owner.id, db);
    await acceptInvitation(removed.id, code, db);
    await removeFriend(owner.id, { targetUserId: removed.id }, db);
    await block(owner.id, blocked.id);
    for (const ref of [code, owner.handle])
      for (const viewer of [removed, blocked]) {
        expect(await previewInvitation(ref, viewer.id, db)).toBeNull();
        await expect(
          acceptInvitation(viewer.id, ref, db)
        ).rejects.toMatchObject(gone);
      }
  });

  it('keeps links that carry a username working and never connects through a group code', async () => {
    const { db, owner, guest, code } = await groupFixture();
    const friend = await account('Mai');
    expect(await previewInvitation(friend.handle, guest, db)).toEqual({
      kind: 'friend',
      status: 'open',
      from: 'Mai',
    });
    expect(await acceptInvitation(guest, friend.handle, db)).toMatchObject({
      status: 'joined',
    });
    expect(await resolveFriendInviter(friend.handle, db)).toMatchObject({
      userId: friend.id,
    });
    expect(await resolveFriendInviter(code, db)).toBeNull();
    expect(
      await pg()`SELECT id FROM public.friendships WHERE user_low=${owner} OR user_high=${owner}`
    ).toHaveLength(0);
  });
});
