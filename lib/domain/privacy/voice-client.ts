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

export async function withVoiceDeadline<T>(
  parent: AbortSignal | undefined,
  ms: number,
  work: (signal: AbortSignal) => Promise<T>
) {
  parent?.throwIfAborted();
  const controller = new AbortController();
  const abort = () => controller.abort();
  parent?.addEventListener('abort', abort, { once: true });
  const timer = setTimeout(abort, ms);
  try {
    return await work(controller.signal);
  } finally {
    clearTimeout(timer);
    parent?.removeEventListener('abort', abort);
  }
}

function send(
  method: 'GET' | 'POST' | 'DELETE',
  parent?: AbortSignal,
  body?: unknown
) {
  const ms = { GET: 10000, POST: 30000, DELETE: 15000 }[method];
  return withVoiceDeadline(parent, ms, async (signal) => {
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
    return response.json() as Promise<unknown>;
  });
}

export async function voiceEligibility(userId: string, signal: AbortSignal) {
  const access = voiceAccess.parse(await send('GET', signal));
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
  return voiceResult.parse(response);
}

export async function removeVoiceSample(userId: string) {
  await send('DELETE', undefined, { userId });
}
