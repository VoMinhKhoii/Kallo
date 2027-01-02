import { eq, sql } from 'drizzle-orm';
import { lockChatGroup } from '@/lib/actions/chat-groups/membership';
import {
  connectWithInviter,
  getFriendshipStatus,
} from '@/lib/actions/groups/friendship';
import { getOrCreateMyProfile } from '@/lib/actions/groups/profile';
import type { Invitation } from '@/lib/api/contracts/social/invites';
import { Errors } from '@/lib/core/errors/catalog';
import { groupJoinedKey } from '@/lib/domain/notifications/group-keys';
import { withNotifications } from '@/lib/domain/notifications/with-notifications';
import { orderedPair } from '@/lib/domain/social/friendship';
import {
  isBlockedPair,
  lockPairSql,
} from '@/lib/domain/social/moderation/blocks';
import { assertGroupCapacity } from '@/lib/domain/social/quota/circle-quota';
import {
  type AppDb,
  type AppTransaction,
  db as defaultDb,
} from '@/lib/infra/db/client';
import { chatGroupMembers } from '@/lib/infra/db/schema';
import { type ResolvedInvite, resolveInvite } from './resolve';

const GROUP_LIMIT = 50;

export const invitationUnavailable = () =>
  Errors.notFound('Liên kết mời không còn hiệu lực.');

async function friendInvitation(
  db: AppDb,
  { inviter, live }: ResolvedInvite,
  viewerId: string | null
): Promise<Invitation | null> {
  const invitation = {
    kind: 'friend' as const,
    from: inviter.displayName?.trim() || inviter.handle,
  };
  if (viewerId === inviter.userId) return { ...invitation, status: 'own' };
  const edge =
    viewerId && (await getFriendshipStatus(viewerId, inviter.userId, db));
  if (edge === 'accepted') return { ...invitation, status: 'joined' };
  if (!live || edge === 'blocked') return null;
  return { ...invitation, status: 'open' };
}

async function groupInvitation(
  db: AppDb | AppTransaction,
  { inviter, live }: ResolvedInvite,
  group: NonNullable<ResolvedInvite['group']>,
  viewerId: string | null
): Promise<Invitation | null> {
  const invitation = {
    kind: 'group' as const,
    from: inviter.displayName?.trim() || inviter.handle,
    name: group.name,
  };
  const [members] = await db
    .select({
      total: sql<number>`count(*)::int`,
      joined: sql<boolean>`coalesce(bool_or(${chatGroupMembers.userId} = ${viewerId}), false)`,
    })
    .from(chatGroupMembers)
    .where(eq(chatGroupMembers.groupId, group.id));
  if (members.joined)
    return { ...invitation, status: 'joined', groupId: group.id };
  if (
    !live ||
    (viewerId && (await isBlockedPair(db, viewerId, inviter.userId)))
  )
    return null;
  return {
    ...invitation,
    status: members.total < GROUP_LIMIT ? 'open' : 'full',
    groupId: null,
  };
}

const describeInvite = (
  db: AppDb,
  invite: ResolvedInvite,
  viewerId: string | null
) =>
  invite.group
    ? groupInvitation(db, invite, invite.group, viewerId)
    : friendInvitation(db, invite, viewerId);

export async function previewInvitation(
  ref: string,
  viewerId: string | null,
  db: AppDb = defaultDb
): Promise<Invitation | null> {
  const invite = await resolveInvite(ref, db);
  return invite && describeInvite(db, invite, viewerId);
}

export async function acceptInvitation(
  actorId: string,
  ref: string,
  db: AppDb = defaultDb
): Promise<Invitation> {
  const invite = await resolveInvite(ref, db);
  const current = invite && (await describeInvite(db, invite, actorId));
  if (!current) throw invitationUnavailable();
  if (current.status === 'joined' || current.status === 'own') return current;
  if (invite.group) return joinGroup(actorId, ref, invite.group.id, invite, db);
  await connectWithInviter(actorId, invite.inviter, db);
  return { ...current, kind: 'friend', status: 'joined' };
}

async function joinGroup(
  actorId: string,
  ref: string,
  groupId: string,
  { inviter }: ResolvedInvite,
  db: AppDb
): Promise<Invitation> {
  await getOrCreateMyProfile(actorId, null, db);
  const { userLow, userHigh } = orderedPair(actorId, inviter.userId);
  return withNotifications(db, async (tx, notify) => {
    await tx.execute(lockPairSql(userLow, userHigh));
    await lockChatGroup(groupId, tx);
    const invite = await resolveInvite(ref, tx);
    const current =
      invite?.group &&
      (await groupInvitation(tx, invite, invite.group, actorId));
    if (current?.kind !== 'group') throw invitationUnavailable();
    if (current.status === 'joined') return current;
    if (current.status === 'full')
      throw Errors.conflict('Nhóm đã đủ 50 thành viên.');
    await assertGroupCapacity(tx, [actorId], actorId);
    const now = sql`clock_timestamp()`;
    await tx
      .insert(chatGroupMembers)
      .values({ groupId, userId: actorId, joinedAt: now, lastReadAt: now });
    await notify([
      {
        recipientId: inviter.userId,
        type: 'group.joined',
        actorId,
        targetType: 'chat_group',
        targetId: groupId,
        groupKey: groupJoinedKey(groupId),
        data: { groupName: current.name },
      },
    ]);
    return { ...current, status: 'joined', groupId };
  });
}
