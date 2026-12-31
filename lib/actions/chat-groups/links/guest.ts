import { and, eq, isNull } from 'drizzle-orm';
import { getOrCreateMyProfile } from '@/lib/actions/groups/profile';
import type {
  LinkPreview,
  LinkResponse,
} from '@/lib/api/contracts/social/group-links';
import { Errors } from '@/lib/core/errors/catalog';
import { assertGroupCapacity } from '@/lib/domain/social/quota/circle-quota';
import { db as defaultDb } from '@/lib/infra/db/client';
import {
  chatGroupMembers,
  chatGroupRequests,
  chatGroups,
} from '@/lib/infra/db/schema';
import type { ChatGroupDb } from '../membership';
import {
  activeLink,
  alreadyJoined,
  checkSize,
  lockRequest,
  membershipReceipt,
  unavailable,
} from './access';

const mine = (actorId: string, code: string) =>
  and(
    eq(chatGroupRequests.linkId, code),
    eq(chatGroupRequests.userId, actorId)
  );

export async function previewGroupLink(
  actorId: string,
  code: string,
  db: ChatGroupDb = defaultDb
): Promise<LinkPreview> {
  const [admission] = await db
    .select({ name: chatGroups.name, groupId: chatGroups.id })
    .from(chatGroupMembers)
    .innerJoin(chatGroups, eq(chatGroups.id, chatGroupMembers.groupId))
    .where(
      and(
        eq(chatGroupMembers.userId, actorId),
        eq(chatGroupMembers.groupLinkReceipt, membershipReceipt(actorId, code)),
        eq(chatGroups.kind, 'group')
      )
    )
    .limit(1);
  if (admission)
    return {
      status: 'member',
      name: admission.name ?? '',
      groupId: admission.groupId,
    };
  const { name, groupId } = await activeLink(db, actorId, code);
  if (await alreadyJoined(db, actorId, groupId))
    return { status: 'member', name, groupId };
  const [request] = await db
    .select({
      requestId: chatGroupRequests.id,
      declined: chatGroupRequests.declinedAt,
    })
    .from(chatGroupRequests)
    .where(mine(actorId, code))
    .limit(1);
  if (request?.declined) return { status: 'declined', name };
  return request
    ? { status: 'pending', name, requestId: request.requestId }
    : { status: 'available', name };
}

export async function respondToGroupLink(
  actorId: string,
  code: string,
  input: LinkResponse,
  db = defaultDb
): Promise<LinkPreview> {
  const link = await activeLink(db, actorId, code);
  if (input.action === 'request' && link.ownerId !== actorId)
    await getOrCreateMyProfile(actorId, null, db);
  return db.transaction(async (tx) => {
    await lockRequest(tx, link.groupId, link.ownerId, actorId);
    const { name, groupId } = await activeLink(tx, actorId, code);
    if (await alreadyJoined(tx, actorId, groupId))
      return { status: 'member', name, groupId };
    if (input.action === 'withdraw') {
      const removed = await tx
        .delete(chatGroupRequests)
        .where(
          and(
            mine(actorId, code),
            eq(chatGroupRequests.id, input.requestId),
            isNull(chatGroupRequests.declinedAt)
          )
        )
        .returning({ id: chatGroupRequests.id });
      if (!removed.length) throw unavailable();
      return { status: 'available', name };
    }
    const [existing] = await tx
      .select({
        id: chatGroupRequests.id,
        declined: chatGroupRequests.declinedAt,
      })
      .from(chatGroupRequests)
      .where(mine(actorId, code))
      .limit(1);
    if (existing && !existing.declined)
      return { status: 'pending', name, requestId: existing.id };
    if (existing)
      await tx
        .delete(chatGroupRequests)
        .where(eq(chatGroupRequests.id, existing.id));
    await checkSize(tx, groupId);
    await assertGroupCapacity(tx, [actorId], actorId);
    if (
      (await tx.$count(
        chatGroupRequests,
        and(
          eq(chatGroupRequests.linkId, code),
          isNull(chatGroupRequests.declinedAt)
        )
      )) >= 50
    )
      throw Errors.conflict('Nhóm đang có quá nhiều yêu cầu.');
    const [request] = await tx
      .insert(chatGroupRequests)
      .values({ linkId: code, userId: actorId })
      .returning({ id: chatGroupRequests.id });
    return { status: 'pending', name, requestId: request.id };
  });
}
