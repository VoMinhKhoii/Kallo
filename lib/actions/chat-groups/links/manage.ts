import { and, asc, eq, isNull, lt, sql } from 'drizzle-orm';
import type {
  LinkManagement,
  LinkState,
} from '@/lib/api/contracts/social/group-links';
import { groupAddedKey } from '@/lib/domain/notifications/group-keys';
import { withNotifications } from '@/lib/domain/notifications/with-notifications';
import { notBlockedWithSql } from '@/lib/domain/social/moderation/blocks';
import {
  assertGroupCapacity,
  assertUnlimitedCircleActor,
} from '@/lib/domain/social/quota/circle-quota';
import { db as defaultDb } from '@/lib/infra/db/client';
import {
  chatGroupLinks,
  chatGroupMembers,
  chatGroupRequests,
  publicProfiles,
} from '@/lib/infra/db/schema';
import { type ChatGroupDb, lockChatGroup } from '../membership';
import {
  activeLink,
  alreadyJoined,
  checkSize,
  live,
  lockRequest,
  membershipReceipt,
  owner,
  unavailable,
} from './access';

const owned = (actorId: string, groupId: string) =>
  and(eq(chatGroupLinks.groupId, groupId), eq(chatGroupLinks.ownerId, actorId));

export async function readGroupLink(
  actorId: string,
  groupId: string,
  db: ChatGroupDb = defaultDb
): Promise<LinkState> {
  await owner(db, actorId, groupId);
  const [link] = await db
    .select({ code: chatGroupLinks.id, expiresAt: chatGroupLinks.expiresAt })
    .from(chatGroupLinks)
    .where(and(owned(actorId, groupId), live()))
    .limit(1);
  if (!link) return { link: null, requests: [] };
  const requests = await db
    .select({
      requestId: chatGroupRequests.id,
      handle: publicProfiles.handle,
      displayName: publicProfiles.displayName,
    })
    .from(chatGroupRequests)
    .innerJoin(
      publicProfiles,
      eq(publicProfiles.userId, chatGroupRequests.userId)
    )
    .where(
      and(
        eq(chatGroupRequests.linkId, link.code),
        isNull(chatGroupRequests.declinedAt),
        notBlockedWithSql(actorId, chatGroupRequests.userId)
      )
    )
    .orderBy(asc(chatGroupRequests.requestedAt));
  return {
    link: { code: link.code, expiresAt: link.expiresAt.toISOString() },
    requests,
  };
}

export async function manageGroupLink(
  actorId: string,
  groupId: string,
  input: LinkManagement,
  db: ChatGroupDb = defaultDb
): Promise<LinkState> {
  return withNotifications(db, async (tx, notify) => {
    if (input.action === 'create' || input.action === 'revoke') {
      await lockChatGroup(groupId, tx);
      await owner(tx, actorId, groupId);
      if (input.action === 'create') {
        await assertUnlimitedCircleActor(tx, actorId);
        await tx
          .delete(chatGroupLinks)
          .where(
            and(
              owned(actorId, groupId),
              lt(chatGroupLinks.expiresAt, sql`clock_timestamp()`)
            )
          );
        await tx
          .insert(chatGroupLinks)
          .values({ groupId, ownerId: actorId })
          .onConflictDoNothing({ target: chatGroupLinks.groupId });
      } else {
        await tx
          .delete(chatGroupLinks)
          .where(
            and(owned(actorId, groupId), eq(chatGroupLinks.id, input.code))
          );
      }
    } else {
      const [row] = await tx
        .select({ userId: chatGroupRequests.userId, code: chatGroupLinks.id })
        .from(chatGroupRequests)
        .innerJoin(
          chatGroupLinks,
          eq(chatGroupLinks.id, chatGroupRequests.linkId)
        )
        .where(
          and(
            owned(actorId, groupId),
            isNull(chatGroupRequests.declinedAt),
            eq(chatGroupRequests.id, input.requestId)
          )
        )
        .limit(1);
      if (!row) throw unavailable();
      await lockRequest(tx, groupId, actorId, row.userId);
      const { name } = await activeLink(tx, row.userId, row.code);
      const pending = and(
        eq(chatGroupRequests.id, input.requestId),
        isNull(chatGroupRequests.declinedAt)
      );
      const decision =
        input.action === 'decline'
          ? tx
              .update(chatGroupRequests)
              .set({ declinedAt: sql`clock_timestamp()` })
          : tx.delete(chatGroupRequests);
      const decided = await decision.where(pending).returning();
      if (!decided.length) throw unavailable();
      if (
        input.action === 'approve' &&
        !(await alreadyJoined(tx, row.userId, groupId))
      ) {
        await assertUnlimitedCircleActor(tx, actorId);
        await checkSize(tx, groupId);
        await assertGroupCapacity(tx, [row.userId]);
        const now = sql`clock_timestamp()`;
        await tx.insert(chatGroupMembers).values({
          groupId,
          userId: row.userId,
          groupLinkReceipt: membershipReceipt(row.userId, row.code),
          joinedAt: now,
          lastReadAt: now,
        });
        await notify([
          {
            recipientId: row.userId,
            type: 'group.added',
            actorId,
            targetType: 'chat_group',
            targetId: groupId,
            groupKey: groupAddedKey(groupId),
            data: { groupName: name },
          },
        ]);
      }
    }
    return readGroupLink(actorId, groupId, tx);
  });
}
