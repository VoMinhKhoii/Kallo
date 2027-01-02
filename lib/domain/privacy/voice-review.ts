import { and, eq, gt, gte, isNotNull, isNull, sql } from 'drizzle-orm';
import { VOICE_CONSENT } from '@/lib/api/contracts/meals';
import { Errors } from '@/lib/core/errors/catalog';
import { db } from '@/lib/infra/db/client';
import { userProfiles, voiceReviewSamples } from '@/lib/infra/db/schema';

const REVIEW_CAPACITY = 40;

export async function verifyVoiceConsent(userId: string) {
  const [current] = await db
    .select({ id: userProfiles.userId })
    .from(userProfiles)
    .where(
      and(
        eq(userProfiles.userId, userId),
        isNotNull(userProfiles.aiProcessingConsentedAt)
      )
    );
  if (!current) throw Errors.aiConsentRequired();
}

export async function beginVoiceReview(userId: string, epoch: string | null) {
  const sampleId = crypto.randomUUID();
  try {
    return await db.transaction(async (tx) => {
      await tx.execute(
        sql`select pg_advisory_xact_lock(hashtext('voice_review_samples'))`
      );
      const [eligible] = await tx
        .select({ userId: userProfiles.userId })
        .from(userProfiles)
        .where(
          and(
            eq(userProfiles.userId, userId),
            gte(userProfiles.age, 18),
            sql`(select count(*) from ${voiceReviewSamples}
                where ${voiceReviewSamples.userId} <> ${userId}) < ${REVIEW_CAPACITY}`,
            epoch === null
              ? isNull(userProfiles.voiceReviewEpoch)
              : eq(userProfiles.voiceReviewEpoch, epoch),
            isNotNull(userProfiles.aiProcessingConsentedAt)
          )
        )
        .for('update');
      if (!eligible) return null;
      const sample = { userId, sampleId, consentVersion: VOICE_CONSENT };
      await tx
        .insert(voiceReviewSamples)
        .values(sample)
        .onConflictDoUpdate({
          target: voiceReviewSamples.userId,
          set: {
            sampleId,
            consentVersion: VOICE_CONSENT,
            consentedAt: sql`now()`,
            expiresAt: sql`now() + interval '167 hours'`,
            wavBase64: null,
            transcript: null,
          },
        });
      return sampleId;
    });
  } catch {
    console.error('[voice] review reservation failed');
    return null;
  }
}

export async function completeVoiceReview(
  userId: string,
  sampleId: string,
  wavBase64: string,
  transcript: string
) {
  try {
    const rows = await db
      .update(voiceReviewSamples)
      .set({ wavBase64, transcript })
      .where(
        and(
          eq(voiceReviewSamples.userId, userId),
          eq(voiceReviewSamples.sampleId, sampleId),
          gt(voiceReviewSamples.expiresAt, sql`now()`)
        )
      )
      .returning({ id: voiceReviewSamples.sampleId });
    return rows.length === 1;
  } catch {
    console.error('[voice] review write failed');
    return false;
  }
}

export async function deleteVoiceReview(userId: string) {
  try {
    await db.transaction(async (tx) => {
      await tx
        .update(userProfiles)
        .set({ voiceReviewEpoch: crypto.randomUUID() })
        .where(eq(userProfiles.userId, userId));
      await tx
        .delete(voiceReviewSamples)
        .where(eq(voiceReviewSamples.userId, userId));
    });
  } catch {
    console.error('[voice] review deletion failed');
    throw Errors.internal();
  }
}
