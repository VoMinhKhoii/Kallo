import { randomInt } from 'node:crypto';
import { and, eq, isNull, sql } from 'drizzle-orm';
import {
  lockChatGroup,
  requireGroupAccess,
} from '@/lib/actions/chat-groups/membership';
import { getOrCreateMyProfile } from '@/lib/actions/groups/profile';
import {
  type GroupLink,
  INVITE_ALPHABET,
  INVITE_CODE_LENGTH,
  type InviteLink,
  type ManageGroupLink,
} from '@/lib/api/contracts/social/invites';
import { Errors } from '@/lib/core/errors/catalog';
import { assertUnlimitedCircleActor } from '@/lib/domain/social/quota/circle-quota';
import {
  type AppDb,
  type AppTransaction,
  db as defaultDb,
} from '@/lib/infra/db/client';
import { inviteLinks } from '@/lib/infra/db/schema';

const expired = sql`${inviteLinks.expiresAt} <= clock_timestamp()`;

const newCode = () =>
  Array.from(
    { length: INVITE_CODE_LENGTH },
    () => INVITE_ALPHABET[randomInt(INVITE_ALPHABET.length)]
  ).join('');

const owned = (ownerId: string, groupId: string | null) =>
  and(
    eq(inviteLinks.ownerId, ownerId),
    groupId ? eq(inviteLinks.groupId, groupId) : isNull(inviteLinks.groupId)
  );

async function readLink(
  db: AppDb | AppTransaction,
  ownerId: string,
  groupId: string | null
): Promise<InviteLink | null> {
  const [link] = await db
    .select({ code: inviteLinks.code, expiresAt: inviteLinks.expiresAt })
    .from(inviteLinks)
    .where(and(owned(ownerId, groupId), sql`NOT ${expired}`))
    .limit(1);
  return link ? { ...link, expiresAt: link.expiresAt.toISOString() } : null;
}

async function issueLink(
  db: AppDb | AppTransaction,
  ownerId: string,
  groupId: string | null
): Promise<InviteLink> {
  const live = await readLink(db, ownerId, groupId);
  if (live) return live;
  await db
    .insert(inviteLinks)
    .values({ code: newCode(), ownerId, groupId })
    .onConflictDoUpdate({
      target: [inviteLinks.ownerId, inviteLinks.groupId],
      set: {
        code: sql`excluded.code`,
        expiresAt: sql`excluded.expires_at`,
      },
      setWhere: expired,
    });
  const issued = await readLink(db, ownerId, groupId);
  if (!issued) throw Errors.conflict('Không thể tạo liên kết mời.');
  return issued;
}

export async function readFriendLink(
  actorId: string,
  db: AppDb = defaultDb
): Promise<InviteLink> {
  await getOrCreateMyProfile(actorId, null, db);
  return issueLink(db, actorId, null);
}

async function requireOwner(
  db: AppDb | AppTransaction,
  actorId: string,
  groupId: string
) {
  const access = await requireGroupAccess(actorId, groupId, db);
  if (access.kind !== 'group' || access.role !== 'owner')
    throw Errors.notFound('Không tìm thấy nhóm chat.');
}

export async function readGroupLink(
  actorId: string,
  groupId: string,
  db: AppDb = defaultDb
): Promise<GroupLink> {
  await requireOwner(db, actorId, groupId);
  return { link: await readLink(db, actorId, groupId) };
}

export async function manageGroupLink(
  actorId: string,
  groupId: string,
  input: ManageGroupLink,
  db: AppDb = defaultDb
): Promise<GroupLink> {
  await getOrCreateMyProfile(actorId, null, db);
  return db.transaction(async (tx) => {
    await lockChatGroup(groupId, tx);
    await requireOwner(tx, actorId, groupId);
    if (input.action === 'create') {
      await assertUnlimitedCircleActor(tx, actorId);
      return { link: await issueLink(tx, actorId, groupId) };
    }
    await tx
      .delete(inviteLinks)
      .where(and(owned(actorId, groupId), eq(inviteLinks.code, input.code)));
    return { link: await readLink(tx, actorId, groupId) };
  });
}
