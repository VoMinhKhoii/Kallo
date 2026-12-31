import { createHash } from 'node:crypto';
import { and, eq, gt, sql } from 'drizzle-orm';
import { Errors } from '@/lib/core/errors/catalog';
import { orderedPair } from '@/lib/domain/social/friendship';
import {
  lockPairSql,
  notBlockedWithSql,
} from '@/lib/domain/social/moderation/blocks';
import type { AppTransaction } from '@/lib/infra/db/client';
import {
  chatGroupLinks,
  chatGroupMembers,
  chatGroups,
} from '@/lib/infra/db/schema';
import {
  type ChatGroupDb,
  lockChatGroup,
  requireGroupAccess,
} from '../membership';

export const membershipReceipt = (actorId: string, code: string) =>
  createHash('sha256')
    .update(actorId + '|' + code.toLowerCase())
    .digest('hex');

export const unavailable = () =>
  Errors.notFound('Liên kết hoặc yêu cầu không còn hiệu lực.');

export const live = () => gt(chatGroupLinks.expiresAt, sql`clock_timestamp()`);

export async function owner(db: ChatGroupDb, actorId: string, groupId: string) {
  const access = await requireGroupAccess(actorId, groupId, db);
  if (access.kind !== 'group' || access.role !== 'owner') throw unavailable();
}

export async function activeLink(
  db: ChatGroupDb,
  actorId: string,
  code: string
) {
  const [row] = await db
    .select({
      groupId: chatGroupLinks.groupId,
      ownerId: chatGroupLinks.ownerId,
      name: chatGroups.name,
    })
    .from(chatGroupLinks)
    .innerJoin(chatGroups, eq(chatGroups.id, chatGroupLinks.groupId))
    .innerJoin(
      chatGroupMembers,
      and(
        eq(chatGroupMembers.groupId, chatGroupLinks.groupId),
        eq(chatGroupMembers.userId, chatGroupLinks.ownerId)
      )
    )
    .where(
      and(
        eq(chatGroupLinks.id, code),
        live(),
        eq(chatGroups.kind, 'group'),
        eq(chatGroupMembers.role, 'owner'),
        notBlockedWithSql(actorId, chatGroupLinks.ownerId)
      )
    )
    .limit(1);
  if (!row) throw unavailable();
  return { ...row, name: row.name ?? '' };
}

export async function lockRequest(
  tx: AppTransaction,
  groupId: string,
  ownerId: string,
  userId: string
) {
  if (userId !== ownerId) {
    const { userLow, userHigh } = orderedPair(ownerId, userId);
    await tx.execute(lockPairSql(userLow, userHigh));
  }
  await lockChatGroup(groupId, tx);
}

export async function alreadyJoined(
  db: ChatGroupDb,
  userId: string,
  groupId: string
) {
  return (
    (await db.$count(
      chatGroupMembers,
      and(
        eq(chatGroupMembers.groupId, groupId),
        eq(chatGroupMembers.userId, userId)
      )
    )) > 0
  );
}

export async function checkSize(tx: AppTransaction, groupId: string) {
  if (
    (await tx.$count(
      chatGroupMembers,
      eq(chatGroupMembers.groupId, groupId)
    )) >= 50
  )
    throw Errors.conflict('Nhóm đã đủ 50 thành viên.');
}
