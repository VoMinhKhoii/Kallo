import { beforeEach, describe, expect, it, vi } from 'vitest';
import { VOICE_BODY_BYTES, VOICE_CONSENT } from '@/lib/api/contracts/meals';
import { Errors } from '@/lib/core/errors/catalog';

const requireAuthAndProfile = vi.fn();
const getEntitlementState = vi.fn();
const reserve = vi.fn();
const settle = vi.fn();
const run = vi.fn((work: () => Promise<Response>) => work());
const createAiSpend = vi.fn(() => ({ reserve, settle, run }));
const transcribeMeal = vi.fn();
const beginVoiceReview = vi.fn();
const verifyVoiceConsent = vi.fn();
const completeVoiceReview = vi.fn();
const deleteVoiceReview = vi.fn();
vi.mock('@/lib/infra/auth/session', () => ({ requireAuthAndProfile }));
vi.mock('@/lib/domain/billing/billing', () => ({ getEntitlementState }));
vi.mock('@/lib/ai/cost/ai-spend', () => ({ createAiSpend }));
vi.mock('@/lib/ai/transcription/transcription', async () => ({
  ...(await import('@/lib/ai/transcription/audio')),
  transcribeMeal,
}));
vi.mock('@/lib/domain/privacy/voice-review', () => ({
  beginVoiceReview,
  completeVoiceReview,
  deleteVoiceReview,
  verifyVoiceConsent,
}));

const { GET, POST, DELETE } = await import('../route');
const userId = '60000000-2222-4000-8000-000000000000';
const other = '30000000-2222-4000-8000-000000000001';
const pcm = Buffer.alloc(32000, 19).toString('base64');
const reviewEpoch = crypto.randomUUID();
const clip = {
  userId,
  reviewEpoch,
  consent: VOICE_CONSENT,
  pcm,
  shareForReview: false,
};

function auth(age: number | null, consent = true) {
  requireAuthAndProfile.mockResolvedValue({
    user: { id: userId },
    profile: {
      age,
      voiceReviewEpoch: reviewEpoch,
      aiProcessingConsentedAt: consent ? new Date() : null,
    },
  });
}

function request(body: unknown = clip, method = 'POST') {
  return new Request('http://localhost/api/v1/logging/voice', {
    method,
    body: JSON.stringify(body),
    headers: { 'Content-Type': 'application/json' },
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  auth(21);
  getEntitlementState.mockResolvedValue({
    tier: 'premium',
    complimentary: false,
  });
  transcribeMeal.mockResolvedValue('phở bò');
  beginVoiceReview.mockResolvedValue('pending');
  completeVoiceReview.mockResolvedValue(true);
});

describe('Premium meal dictation', () => {
  it('checks paid access both before recording and again on submission', async () => {
    getEntitlementState.mockResolvedValueOnce({
      tier: 'premium',
      complimentary: true,
    });
    expect((await GET()).status).toBe(402);
    getEntitlementState.mockResolvedValueOnce({
      tier: 'premium',
      complimentary: true,
    });
    expect((await POST(request())).status).toBe(402);
    expect(reserve).not.toHaveBeenCalled();
    auth(16);
    expect(await (await GET()).json()).toEqual({
      userId,
      reviewEpoch,
      canShare: false,
    });
    auth(22, false);
    expect(await (await GET()).json()).toEqual({
      userId,
      reviewEpoch,
      canShare: true,
    });
  });

  it('requires the session, real entitlement and AI consent before reading or spending', async () => {
    requireAuthAndProfile.mockRejectedValueOnce(Errors.notAuthenticated());
    getEntitlementState.mockResolvedValueOnce({ tier: 'free' });
    auth(25, false);
    for (const status of [401, 402, 403]) {
      const req = request();
      expect((await POST(req)).status).toBe(status);
      expect(req.bodyUsed).toBe(false);
    }
    expect(reserve).not.toHaveBeenCalled();
    expect(transcribeMeal).not.toHaveBeenCalled();
  });

  it('refuses to read or call the provider while the budget guard is unavailable', async () => {
    reserve.mockRejectedValueOnce(Errors.rateLimiterUnavailable());
    const req = request();
    expect((await POST(req)).status).toBe(503);
    expect(req.bodyUsed).toBe(false);
    expect(transcribeMeal).not.toHaveBeenCalled();
  });

  it.each([
    [{ consent: 'old-disclosure' }, 400],
    [{ reviewEpoch: undefined }, 400],
    [{ shareForReview: undefined }, 400],
    [{ userId: other }, 401],
    [{ pcm: pcm + '?' }, 400],
    [{ pcm: Buffer.alloc(32000).toString('base64') }, 422],
    [{ pcm: 'A'.repeat(VOICE_BODY_BYTES) }, 413],
  ] as const)(
    'rejects invalid or mismatched recordings %#',
    async (patch, status) => {
      expect((await POST(request({ ...clip, ...patch }))).status).toBe(status);
      expect(settle).toHaveBeenCalledOnce();
      expect(transcribeMeal).not.toHaveBeenCalled();
      expect(beginVoiceReview).not.toHaveBeenCalled();
    }
  );

  it('returns only reviewable text and never retains a default recording', async () => {
    const result = await POST(request());
    expect(result.status).toBe(200);
    expect(result.headers.get('cache-control')).toContain('no-store');
    expect(await result.json()).toEqual({ text: 'phở bò', shared: false });
    expect(createAiSpend).toHaveBeenCalledWith('voice', {
      userId,
      rateLimit: { policy: 'voice', key: { kind: 'user', value: userId } },
    });
    expect(run).toHaveBeenCalledOnce();
    expect(settle).toHaveBeenCalledOnce();
    expect(beginVoiceReview).not.toHaveBeenCalled();
    expect(completeVoiceReview).not.toHaveBeenCalled();
  });

  it.each([null, 17])('ignores review opt-in if age is %s', async (age) => {
    auth(age);
    const result = await POST(request({ ...clip, shareForReview: true }));
    expect(await result.json()).toEqual({ text: 'phở bò', shared: false });
    expect(beginVoiceReview).not.toHaveBeenCalled();
  });

  it('keeps the opted-in recording only under its pending ID', async () => {
    const result = await POST(request({ ...clip, shareForReview: true }));
    expect(beginVoiceReview).toHaveBeenCalledWith(userId, reviewEpoch);
    expect(completeVoiceReview).toHaveBeenCalledWith(
      userId,
      'pending',
      transcribeMeal.mock.calls[0]?.[0],
      'phở bò'
    );
    expect(await result.json()).toEqual({ text: 'phở bò', shared: true });
  });

  it('rechecks AI permission after upload and never calls Vertex on withdrawal', async () => {
    verifyVoiceConsent.mockRejectedValueOnce(Errors.aiConsentRequired());
    expect((await POST(request())).status).toBe(403);
    expect(transcribeMeal).not.toHaveBeenCalled();
    expect(settle).toHaveBeenCalledOnce();
  });

  it('honors a deletion while the client was uploading a previously approved clip', async () => {
    beginVoiceReview.mockResolvedValueOnce(null);
    const res = await POST(
      request({ ...clip, shareForReview: true, reviewEpoch: null })
    );
    expect(beginVoiceReview).toHaveBeenCalledWith(userId, null);
    expect(await res.json()).toEqual({ text: 'phở bò', shared: false });
    expect(completeVoiceReview).not.toHaveBeenCalled();
  });

  it('still returns the draft if a pending sample was withdrawn', async () => {
    completeVoiceReview.mockResolvedValueOnce(false);
    const result = await POST(request({ ...clip, shareForReview: true }));
    expect(await result.json()).toEqual({ text: 'phở bò', shared: false });
  });

  it('does not store a failed transcription and releases its lease', async () => {
    transcribeMeal.mockRejectedValueOnce(Errors.validationFailed('No speech'));
    expect(
      (await POST(request({ ...clip, shareForReview: true }))).status
    ).toBe(400);
    expect(settle).toHaveBeenCalledOnce();
    expect(completeVoiceReview).not.toHaveBeenCalled();
  });

  it('leaves the current account untouched if the deletion request lost its body', async () => {
    const res = await DELETE(
      new Request('http://localhost/api/v1/logging/voice', { method: 'DELETE' })
    );
    expect(res.status).toBe(400);
    expect(deleteVoiceReview).not.toHaveBeenCalled();
  });

  it('allows deletion after downgrade and consent withdrawal, only by the owner', async () => {
    auth(17, false);
    expect((await DELETE(request({ userId: other }, 'DELETE'))).status).toBe(
      401
    );
    expect((await DELETE(request({ userId }, 'DELETE'))).status).toBe(200);
    expect(getEntitlementState).not.toHaveBeenCalled();
    expect(deleteVoiceReview).toHaveBeenCalledOnce();
    expect(deleteVoiceReview).toHaveBeenCalledWith(userId);
  });
});
