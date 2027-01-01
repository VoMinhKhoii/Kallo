import { and, eq } from 'drizzle-orm';
import { transferGroupBodySchema } from '@/lib/api/contracts/social/chat-groups';
import { Errors } from '@/lib/core/errors/catalog';
import { leaveChatGroupSchema } from '@/lib/core/validation/chat';
import { orderedPair } from '@/lib/domain/social/friendship';
import {
  isBlockedPair,
  lockPairSql,
} from '@/lib/domain/social/moderation/blocks';
import { db as defaultDb } from '@/lib/infra/db/client';
import { chatGroupMembers, chatGroups } from '@/lib/infra/db/schema';
import {
  type ChatGroupDb,
  lockChatGroup,
  requireGroupAccess,
} from './membership';

const transferSchema = leaveChatGroupSchema.extend(
  transferGroupBodySchema.shape
);

export async function transferAndLeave(
  actorId: string,
  input: { groupId: string; newOwnerUserId: string },
  db: ChatGroupDb = defaultDb
): Promise<{ left: true }> {
  const { groupId, newOwnerUserId } = transferSchema.parse(input);
  if (actorId === newOwnerUserId)
    throw Errors.validationFailed('Hãy chọn một thành viên khác.');
  return db.transaction(async (tx) => {
    const { userLow, userHigh } = orderedPair(actorId, newOwnerUserId);
    await tx.execute(lockPairSql(userLow, userHigh));
    await lockChatGroup(groupId, tx);
    const access = await requireGroupAccess(actorId, groupId, tx, {
      lock: 'update',
    });
    if (access.kind !== 'group' || access.role !== 'owner')
      throw Errors.notFound('Không tìm thấy nhóm chat.');
    const missing = () => Errors.notFound('Không tìm thấy thành viên.');
    if (await isBlockedPair(tx, actorId, newOwnerUserId)) throw missing();
    const [promoted] = await tx
      .update(chatGroupMembers)
      .set({ role: 'owner' })
      .where(
        and(
          eq(chatGroupMembers.groupId, groupId),
          eq(chatGroupMembers.userId, newOwnerUserId),
          eq(chatGroupMembers.role, 'member')
        )
      )
      .returning({ id: chatGroupMembers.id });
    if (!promoted) throw missing();
    await tx
      .update(chatGroups)
      .set({ createdBy: newOwnerUserId })
      .where(eq(chatGroups.id, groupId));
    await tx
      .delete(chatGroupMembers)
      .where(
        and(
          eq(chatGroupMembers.groupId, groupId),
          eq(chatGroupMembers.userId, actorId)
        )
      );
    return { left: true };
  });
}
