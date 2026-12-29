import { createAiSpend } from '@/lib/ai/cost/ai-spend';
import {
  prepareRecording,
  transcribeMeal,
} from '@/lib/ai/transcription/transcription';
import {
  VOICE_BODY_BYTES,
  voiceOwner,
  voiceRequest,
} from '@/lib/api/contracts/meals';
import { handleRouteError } from '@/lib/api/respond';
import { isAppError } from '@/lib/core/errors/app-error';
import { Errors } from '@/lib/core/errors/catalog';
import { getEntitlementState } from '@/lib/domain/billing/billing';
import { assertAiConsent } from '@/lib/domain/privacy/ai-consent';
import {
  beginVoiceReview,
  completeVoiceReview,
  deleteVoiceReview,
  verifyVoiceConsent,
} from '@/lib/domain/privacy/voice-review';
import { requireAuthAndProfile } from '@/lib/infra/auth/session';
import { readBoundedJson } from '@/lib/infra/http/bounded-body';

function assertOwner(owner: string, current: string) {
  if (owner !== current) throw Errors.notAuthenticated();
}

function json(data: unknown) {
  return Response.json(data, {
    headers: { 'Cache-Control': 'private, no-store' },
  });
}

async function transcribe(
  request: Request,
  body: ReturnType<typeof voiceRequest.parse>
) {
  const { userId, pcm, shareForReview, reviewEpoch } = body;
  const { wav, durationMs } = prepareRecording(pcm);
  const sampleId =
    shareForReview && !request.signal.aborted
      ? await beginVoiceReview(userId, reviewEpoch)
      : null;
  await verifyVoiceConsent(userId);
  const start = Date.now();
  let outcome = 'unavailable';
  let text: string;
  try {
    text = await transcribeMeal(wav, request.signal);
    outcome = 'success';
  } catch (error) {
    if (isAppError(error) && error.code === 'VOICE_NO_SPEECH')
      outcome = 'no_speech';
    if (request.signal.aborted) outcome = 'cancelled';
    throw error;
  } finally {
    console.info(
      JSON.stringify({
        event: 'voice_transcription',
        outcome,
        durationMs,
        providerMs: Date.now() - start,
      })
    );
  }
  const shared =
    sampleId && !request.signal.aborted
      ? await completeVoiceReview(userId, sampleId, wav, text)
      : false;
  return json({ text, shared });
}

async function requirePaidVoice(userId: string) {
  const access = await getEntitlementState({ userId });
  if (access.tier !== 'premium' || access.complimentary) {
    throw Errors.featureLocked('ai_analysis', 'not_entitled');
  }
}

export async function GET() {
  try {
    const { user, profile } = await requireAuthAndProfile();
    await requirePaidVoice(user.id);
    return json({
      userId: user.id,
      canShare: (profile.age ?? 0) >= 18,
      reviewEpoch: profile.voiceReviewEpoch,
    });
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function POST(request: Request) {
  try {
    const { user, profile } = await requireAuthAndProfile();
    await requirePaidVoice(user.id);
    assertAiConsent(profile);
    const spend = createAiSpend('voice', {
      userId: user.id,
      rateLimit: { policy: 'voice', key: { kind: 'user', value: user.id } },
    });
    await spend.reserve();
    try {
      const body = voiceRequest.parse(
        await readBoundedJson(request, VOICE_BODY_BYTES)
      );
      assertOwner(body.userId, user.id);
      const shareForReview = body.shareForReview && (profile.age ?? 0) >= 18;
      return await spend.run(() =>
        transcribe(request, { ...body, shareForReview })
      );
    } finally {
      await spend.settle();
    }
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function DELETE(request: Request) {
  try {
    const { user } = await requireAuthAndProfile();
    const body = voiceOwner.parse(await readBoundedJson(request, 256));
    assertOwner(body.userId, user.id);
    await deleteVoiceReview(user.id);
    return json({ ok: true });
  } catch (error) {
    return handleRouteError(error);
  }
}
