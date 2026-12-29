'use client';

import {
  VOICE_CONSENT,
  voiceAccess,
  voiceResult,
} from '@/lib/api/contracts/meals';
import { ensureFreshBrowserSession } from '@/lib/infra/supabase/browser-session';
import type { AnalyticsEvents } from '@/lib/infra/telemetry/analytics/events';

export type VoiceProblem = NonNullable<AnalyticsEvents['voice_meal']['reason']>;

export class VoiceError extends Error {
  constructor(public readonly problem: VoiceProblem) {
    super(problem);
  }
}

async function send(
  method: 'GET' | 'POST' | 'DELETE',
  signal?: AbortSignal,
  body?: unknown
) {
  await ensureFreshBrowserSession(signal);
  const response = await fetch('/api/v1/logging/voice', {
    method,
    signal,
    cache: 'no-store',
    headers: { 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!response.ok) {
    const reasons: Record<number, VoiceProblem> = {
      402: 'paid',
      403: 'consent',
      422: 'noSpeech',
      429: 'limit',
    };
    throw new VoiceError(reasons[response.status] ?? 'network');
  }
  return response;
}

export async function voiceEligibility(userId: string, signal: AbortSignal) {
  const response = await send('GET', signal);
  const access = voiceAccess.parse(await response.json());
  if (access.userId !== userId) throw new VoiceError('network');
  return access;
}

export async function submitVoice(
  userId: string,
  pcm: string,
  shareForReview: boolean,
  reviewEpoch: string | null,
  signal: AbortSignal
) {
  const response = await send('POST', signal, {
    userId,
    pcm,
    shareForReview,
    reviewEpoch,
    consent: VOICE_CONSENT,
  });
  return voiceResult.parse(await response.json());
}

export async function removeVoiceSample(userId: string) {
  await send('DELETE', AbortSignal.timeout(15000), { userId });
}
