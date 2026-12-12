import { and, desc, eq, lt } from 'drizzle-orm';
import { after } from 'next/server';
import { Errors } from '@/lib/core/errors/catalog';
import {
  getChatGroupSchema,
  sendChatGroupMessageSchema,
} from '@/lib/core/validation/chat';
import { sendChatMessagePush } from '@/lib/domain/notifications/push';
import { visibleChatMessageSql } from '@/lib/domain/social/chat/message-visibility';
import { notBlockedWithSql } from '@/lib/domain/social/moderation/blocks';
import { assertAcceptableText } from '@/lib/domain/social/moderation/text-filter';
import { assertUnlimitedCircleActor } from '@/lib/domain/social/quota/circle-quota';
import { db as defaultDb } from '@/lib/infra/db/client';
import {
  chatGroupMembers,
  chatGroupMessages,
  chatGroups,
} from '@/lib/infra/db/schema';
import { assertRateLimit } from '@/lib/infra/rate-limit/limiter/limiter';
import { type ChatGroupDb, requireGroupAccess } from './membership';
import type { ChatGroupMessage } from './types';

/** Most-recent messages loaded per thread open — no cursor yet (deferred). */
const MESSAGE_PAGE_SIZE = 30;

export async function listChatGroupMessages(
  actorId: string,
  input: { groupId: string },
  db: ChatGroupDb = defaultDb
): Promise<ChatGroupMessage[]> {
  const parsed = getChatGroupSchema.parse(input);
  await requireGroupAccess(actorId, parsed.groupId, db);

  const openedAt = new Date();
  const [rows] = await Promise.all([
    db
      .select({
        id: chatGroupMessages.id,
        groupId: chatGroupMessages.groupId,
        senderId: chatGroupMessages.senderId,
        body: chatGroupMessages.body,
        createdAt: chatGroupMessages.createdAt,
      })
      .from(chatGroupMessages)
      .where(
        and(
          eq(chatGroupMessages.groupId, parsed.groupId),
          // In a named group both people of a block stay members; each simply
          // stops seeing the other's messages. (A direct chat is already
          // closed by requireGroupAccess once the edge is not 'accepted'.)
          visibleChatMessageSql(actorId, chatGroupMessages)
        )
      )
      .orderBy(desc(chatGroupMessages.createdAt), desc(chatGroupMessages.id))
      .limit(MESSAGE_PAGE_SIZE),
    db
      .update(chatGroupMembers)
      .set({ lastReadAt: openedAt })
      .where(
        and(
          eq(chatGroupMembers.groupId, parsed.groupId),
          eq(chatGroupMembers.userId, actorId),
          lt(chatGroupMembers.lastReadAt, openedAt)
        )
      ),
  ]);

  return rows.reverse().map((row) => ({
    ...row,
    createdAt: row.createdAt.toISOString(),
  }));
}

export async function sendChatGroupMessage(
  actorId: string,
  input: { groupId: string; body: string },
  db: ChatGroupDb = defaultDb
): Promise<ChatGroupMessage> {
  const parsed = sendChatGroupMessageSchema.parse(input);
  assertAcceptableText(parsed.body);

  // Per-actor cap FIRST, before any database work. It bounds the write and the
  // push fan-out the write triggers — but placed after `requireGroupAccess` it
  // bounded neither for a caller feeding it group ids it has no access to:
  // every rejected send still cost the membership lookup (and, for groups, the
  // circle-quota read) on a two-connection pool. `degraded`, so a limiter
  // outage never blocks a message.
  await assertRateLimit('chatMessageSend', { kind: 'user', value: actorId });

  const access = await requireGroupAccess(actorId, parsed.groupId, db);
  // Group chat is premium; 1:1 direct chats stay free.
  if (access.kind === 'group') {
    await assertUnlimitedCircleActor(db, actorId);
  }

  // The message, the activity bump and the push audience are ONE transaction:
  // a member who joins between the write and the audience capture must not be
  // handed a preview of a message sent before they were in the room. Sharing a
  // transaction is not on its own enough for that (READ COMMITTED gives each
  // statement a fresh snapshot) — what serialises it is the chat_groups row.
  // The bump takes that row's write lock FIRST, and every membership change
  // (addChatGroupMembers / removeChatGroupMember) opens with the same
  // `lockChatGroup` FOR UPDATE, so a concurrent join either lands entirely
  // before this message exists or entirely after this audience was read.
  const { row, recipientIds } = await db.transaction(async (tx) => {
    await tx
      .update(chatGroups)
      .set({ updatedAt: new Date() })
      .where(eq(chatGroups.id, parsed.groupId));

    const [message] = await tx
      .insert(chatGroupMessages)
      .values({
        groupId: parsed.groupId,
        senderId: actorId,
        body: parsed.body,
      })
      .returning();

    // Member list (sender included) read under the lock: it both
    // re-verifies the sender's membership — requireGroupAccess above ran
    // before the lock, so a concurrent removal could have landed since —
    // and derives the push audience from the same snapshot. Members in a
    // blocked relation with the sender are dropped in the query itself: the
    // thread read hides this message from them, so its preview must not
    // reach them either. The sender always survives the filter (no self-block).
    const members = await tx
      .select({ userId: chatGroupMembers.userId })
      .from(chatGroupMembers)
      .where(
        and(
          eq(chatGroupMembers.groupId, parsed.groupId),
          notBlockedWithSql(actorId, chatGroupMembers.userId)
        )
      );
    if (!members.some((member) => member.userId === actorId)) {
      throw Errors.notFound('Không tìm thấy nhóm chat.');
    }

    return {
      row: message,
      recipientIds: members
        .filter((member) => member.userId !== actorId)
        .map((member) => member.userId),
    };
  });

  // Push only, never a notification row: chat unread is already carried by
  // chat_group_members.lastReadAt, and a row here would double-badge (Gate 3).
  after(() =>
    sendChatMessagePush({
      groupId: parsed.groupId,
      senderId: actorId,
      preview: parsed.body,
      recipientIds,
    })
  );

  return { ...row, createdAt: row.createdAt.toISOString() };
}
