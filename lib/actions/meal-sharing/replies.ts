'use server';

// ---------------------------------------------------------------------------
// Meal-share reply create
// ---------------------------------------------------------------------------

import { and, eq } from 'drizzle-orm';
import { createShareReplyBodySchema } from '@/lib/api/contracts/social/share-replies';
import { Errors } from '@/lib/core/errors/catalog';
import { shareReplyKey } from '@/lib/domain/notifications/group-keys';
import { withNotifications } from '@/lib/domain/notifications/with-notifications';
import {
  publicProfileColumns,
  toPublicIdentity,
} from '@/lib/domain/social/identity/public-identity';
import { notBlockedWithSql } from '@/lib/domain/social/moderation/blocks';
import { assertAcceptableText } from '@/lib/domain/social/moderation/text-filter';
import { notificationPreview } from '@/lib/domain/social/notification-preview';
import type { ShareReply } from '@/lib/domain/social/shares/replies';
import { canViewShareOwnedBy } from '@/lib/domain/social/shares/share-visibility';
import { requireAuthAndProfile } from '@/lib/infra/auth/session';
import { db } from '@/lib/infra/db/client';
import {
  mealShareReplies,
  mealShares,
  publicProfiles,
} from '@/lib/infra/db/schema';
import { assertRateLimit } from '@/lib/infra/rate-limit/limiter/limiter';

/**
 * Post a reply to a share. canViewShare is the sole tenant boundary (Drizzle
 * bypasses RLS), mirroring toggleShareReactionAction — you may reply to any
 * meal you can see (owner, accepted friend, or co-member of a group with the
 * owner). A block between the replier and the owner fails that gate (404),
 * group or not. Returns the enriched reply so the client can append it
 * optimistically.
 */
export async function createShareReplyAction(input: {
  shareId: string;
  replyId?: string;
  body: string;
}): Promise<ShareReply> {
  const parsed = createShareReplyBodySchema.parse(input);
  const { user } = await requireAuthAndProfile();
  // 422 before the limiter: a rejected draft is not a spent reply.
  assertAcceptableText(parsed.body);

  // Per-actor cap before the write — bounds the reply and its push fan-out.
  await assertRateLimit('shareReply', { kind: 'user', value: user.id });

  return withNotifications(db, async (tx, notify) => {
    const lockedShares = await tx
      .select({
        id: mealShares.id,
        actorId: mealShares.actorId,
        sharedAt: mealShares.sharedAt,
        visibility: mealShares.visibility,
      })
      .from(mealShares)
      .where(eq(mealShares.id, parsed.shareId))
      .for('update');
    if (lockedShares.length === 0) {
      throw Errors.notFound('Không tìm thấy bài chia sẻ.');
    }
    if (!(await canViewShareOwnedBy(user.id, lockedShares[0], tx))) {
      throw Errors.notFound('Không tìm thấy bài chia sẻ.');
    }

    const [inserted] = await tx
      .insert(mealShareReplies)
      .values({
        id: parsed.replyId ?? undefined,
        shareId: parsed.shareId,
        userId: user.id,
        body: parsed.body,
      })
      .onConflictDoNothing({ target: mealShareReplies.id })
      .returning({
        id: mealShareReplies.id,
        userId: mealShareReplies.userId,
        body: mealShareReplies.body,
        createdAt: mealShareReplies.createdAt,
      });

    let reply = inserted;
    if (!reply && parsed.replyId) {
      [reply] = await tx
        .select({
          id: mealShareReplies.id,
          userId: mealShareReplies.userId,
          body: mealShareReplies.body,
          createdAt: mealShareReplies.createdAt,
        })
        .from(mealShareReplies)
        .where(
          and(
            eq(mealShareReplies.id, parsed.replyId),
            eq(mealShareReplies.userId, user.id)
          )
        )
        .limit(1);
    }
    if (!reply || reply.userId !== user.id) {
      throw Errors.validationFailed('Mã trả lời đã được sử dụng.');
    }

    // Only a reply this call actually CREATED is new activity. A retry of the
    // same replyId took the conflict branch and loaded the row the first
    // attempt already wrote — and already notified for — so re-notifying here
    // would refresh the aggregate a second time and republish the preview.
    // Worse, `parsed.body` on a retry need not equal what was persisted, so
    // the preview would rewrite history; the persisted `reply.body` is the
    // only authoritative text. `pushRecipients` stays empty on that path.
    // Hydrated before the fan-out, not after it: the optimistic append needs
    // this identity anyway, and reading it first lets the push reuse the name
    // instead of making push.ts re-read the profile post-commit.
    const [author] = await tx
      .select({
        userId: publicProfiles.userId,
        ...publicProfileColumns,
      })
      .from(publicProfiles)
      .where(eq(publicProfiles.userId, user.id))
      .limit(1);

    if (inserted) {
      // Thread audience: the meal's owner plus everyone who already replied
      // (the insert above is included, hence the author filter). One aggregated
      // row per recipient per share — "X and 2 others replied".
      // Prior repliers are re-gated on their CURRENT visibility: notification
      // content (previewBody) must never outlive the access it rode in on, so
      // an unfriended replier drops out of the audience. The owner always sees
      // their own share and skips the check.
      // A prior replier in a blocked relation with this author never hears
      // about — or gets a preview of — this reply (the thread read hides it
      // from them too), so they are dropped in the query itself. The owner
      // cannot be one: the gate above refused.
      const repliers = await tx
        .selectDistinct({ userId: mealShareReplies.userId })
        .from(mealShareReplies)
        .where(
          and(
            eq(mealShareReplies.shareId, parsed.shareId),
            notBlockedWithSql(user.id, mealShareReplies.userId)
          )
        );
      const candidateIds = [
        ...new Set(repliers.map((row) => row.userId)),
      ].filter((id) => id !== user.id && id !== lockedShares[0].actorId);
      const visible = await Promise.all(
        candidateIds.map((candidateId) =>
          canViewShareOwnedBy(candidateId, lockedShares[0], tx)
        )
      );
      const visibleReplierIds = candidateIds.filter(
        (_, index) => visible[index]
      );
      const recipientIds = [
        lockedShares[0].actorId,
        ...visibleReplierIds,
      ].filter((id) => id !== user.id);
      const previewBody = notificationPreview(reply.body);
      await notify(
        recipientIds.map((recipientId) => ({
          recipientId,
          type: 'share.reply' as const,
          actorId: user.id,
          objectType: 'share',
          objectId: parsed.shareId,
          groupKey: shareReplyKey(parsed.shareId),
          data: { previewBody },
        })),
        {
          actorName: author?.displayName?.trim() || author?.handle || undefined,
        }
      );
    }

    return {
      id: reply.id,
      author: toPublicIdentity({
        userId: author?.userId ?? user.id,
        handle: author?.handle ?? '',
        displayName: author?.displayName ?? null,
        avatarSeed: author?.avatarSeed ?? null,
        avatarUrl: author?.avatarUrl ?? null,
        avatarPath: author?.avatarPath ?? null,
      }),
      isSelf: true,
      body: reply.body,
      createdAt: reply.createdAt.toISOString(),
    };
  });
}
