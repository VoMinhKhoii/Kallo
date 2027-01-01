import { and, eq } from 'drizzle-orm';
import { Errors } from '@/lib/core/errors/catalog';
import { getChatGroupSchema } from '@/lib/core/validation/chat';
import { db as defaultDb } from '@/lib/infra/db/client';
import { chatGroups } from '@/lib/infra/db/schema';
import {
  type ChatGroupDb,
  lockChatGroup,
  requireGroupAccess,
} from './membership';

export async function disbandChatGroup(
  actorId: string,
  groupId: string,
  db: ChatGroupDb = defaultDb
): Promise<{ deleted: true }> {
  const { groupId: id } = getChatGroupSchema.parse({ groupId });
  return db.transaction(async (tx) => {
    await lockChatGroup(id, tx);
    const access = await requireGroupAccess(actorId, id, tx, {
      lock: 'update',
    });
    if (access.kind !== 'group' || access.role !== 'owner')
      throw Errors.notFound('Không tìm thấy nhóm chat.');
    await tx
      .delete(chatGroups)
      .where(and(eq(chatGroups.id, id), eq(chatGroups.kind, 'group')));
    return { deleted: true };
  });
}
