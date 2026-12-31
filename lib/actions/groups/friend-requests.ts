import { and, eq } from 'drizzle-orm';
import { getOrCreateDirectChatGroup } from '@/lib/actions/chat-groups/direct-chats';
import {
  lockChatGroup,
  requireGroupAccess,
} from '@/lib/actions/chat-groups/membership';
import {
  type FriendRequestBody,
  friendRequestBodySchema,
} from '@/lib/api/contracts/social/friend-requests';
import { Errors } from '@/lib/core/errors/catalog';
import { withNotifications } from '@/lib/domain/notifications/with-notifications';
import { orderedPair } from '@/lib/domain/social/friendship';
import {
  isBlockedPair,
  lockPairSql,
} from '@/lib/domain/social/moderation/blocks';
import { hasRemoved } from '@/lib/domain/social/moderation/removals';
import { assertFriendCapacity } from '@/lib/domain/social/quota/circle-quota';
import { db as defaultDb } from '@/lib/infra/db/client';
import {
  circleEvents,
  friendships,
  publicProfiles,
} from '@/lib/infra/db/schema';
import { notifyInviterOfJoin } from './friendship';
import { getOrCreateMyProfile } from './profile';
import type { Db } from './types';

function unavailable() {
  return Errors.notFound('Không thể thực hiện lời mời này.');
}

export async function respondToFriendRequest(
  actorId: string,
  input: FriendRequestBody,
  db: Db = defaultDb
): Promise<{ status: 'pending' | 'accepted' | 'dismissed' }> {
  const request = friendRequestBodySchema.parse(input);
  const { targetUserId, action } = request;
  if (actorId === targetUserId)
    throw Errors.validationFailed('Không thể kết nối với chính mình.');
  const { userLow, userHigh } = orderedPair(actorId, targetUserId);
  if (action === 'send') await getOrCreateMyProfile(actorId, null, db);
  return withNotifications(db, async (tx, notify) => {
    await tx.execute(lockPairSql(userLow, userHigh));
    if (action === 'send') {
      const group = await lockChatGroup(request.groupId, tx);
      if (group.kind !== 'group') throw unavailable();
      await requireGroupAccess(actorId, request.groupId, tx);
      await requireGroupAccess(targetUserId, request.groupId, tx);
    }
    const [edge] = await tx
      .select({
        id: friendships.id,
        status: friendships.status,
        requestedBy: friendships.requestedBy,
      })
      .from(friendships)
      .where(
        and(
          eq(friendships.userLow, userLow),
          eq(friendships.userHigh, userHigh)
        )
      )
      .for('update');
    if (action !== 'send') {
      const initiator = action === 'cancel' ? actorId : targetUserId;
      if (
        !edge ||
        edge.id !== request.friendshipId ||
        edge.status !== 'pending' ||
        edge.requestedBy !== initiator
      )
        throw unavailable();
      if (action !== 'accept') {
        await tx.delete(friendships).where(eq(friendships.id, edge.id));
        return { status: 'dismissed' as const };
      }
    }
    if (
      edge?.status === 'blocked' ||
      (await isBlockedPair(tx, actorId, targetUserId)) ||
      (await hasRemoved(tx, actorId, targetUserId)) ||
      (await hasRemoved(tx, targetUserId, actorId))
    )
      throw unavailable();
    const [target] = await tx
      .select({
        handle: publicProfiles.handle,
        name: publicProfiles.displayName,
      })
      .from(publicProfiles)
      .where(eq(publicProfiles.userId, targetUserId))
      .limit(1);
    if (!target) throw unavailable();
    if (action === 'send') {
      if (edge?.status === 'accepted') return { status: 'accepted' as const };
      if (edge && edge.requestedBy !== actorId)
        throw Errors.conflict('Bạn đã nhận được lời mời kết bạn từ người này.');
      if (!edge)
        await tx.insert(friendships).values({
          userLow,
          userHigh,
          requestedBy: actorId,
          status: 'pending',
        });
      return { status: 'pending' as const };
    }
    await assertFriendCapacity(tx, {
      accepterId: actorId,
      inviterId: targetUserId,
      inviterName: target.name?.trim() || target.handle,
    });
    await tx
      .update(friendships)
      .set({ status: 'accepted', updatedAt: new Date() })
      .where(eq(friendships.id, request.friendshipId));
    await tx.insert(circleEvents).values({
      actorId,
      type: 'friend_accepted',
      refId: request.friendshipId,
    });
    await notifyInviterOfJoin(
      notify,
      actorId,
      targetUserId,
      request.friendshipId
    );
    await getOrCreateDirectChatGroup(actorId, targetUserId, tx);
    return { status: 'accepted' as const };
  });
}
