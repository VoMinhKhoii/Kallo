import { describe, expect, it } from 'vitest';
import {
  classifyPreStreamRefusal,
  preStreamErrorMessage,
  preStreamFailure,
} from '@/lib/ai/streaming/pre-stream-refusal';

const consentBody = {
  error: {
    code: 'ai_consent_required',
    message: 'Allow Kallo to send your meal first.',
    retryable: false,
  },
};

describe('classifyPreStreamRefusal', () => {
  it('reads a plain 403 as an error, not a consent prompt', () => {
    // The origin lock, a WAF or Cloud Run: no body, a legacy string body, or
    // a structured body with some other code.
    expect(classifyPreStreamRefusal(403, null)).toBe('error');
    expect(classifyPreStreamRefusal(403, { error: 'Forbidden' })).toBe('error');
    expect(
      classifyPreStreamRefusal(403, {
        error: { code: 'NOT_AUTHENTICATED', message: 'Forbidden' },
      })
    ).toBe('error');
    expect(classifyPreStreamRefusal(403, '<html>denied</html>')).toBe('error');
  });

  it('asks for consent on a 403 carrying ai_consent_required', () => {
    expect(classifyPreStreamRefusal(403, consentBody)).toBe('consentRequired');
  });

  it('reads a 402 as paymentRequired, whatever the body says', () => {
    expect(
      classifyPreStreamRefusal(402, { error: { code: 'feature_locked' } })
    ).toBe('paymentRequired');
    expect(classifyPreStreamRefusal(402, null)).toBe('paymentRequired');
  });

  it('reads any other failure as an error', () => {
    expect(classifyPreStreamRefusal(429, { error: 'slow down' })).toBe('error');
    expect(classifyPreStreamRefusal(500, null)).toBe('error');
  });
});

describe('preStreamErrorMessage', () => {
  it('takes the message from either envelope, else names the status', () => {
    expect(preStreamErrorMessage(403, consentBody)).toBe(
      'Allow Kallo to send your meal first.'
    );
    expect(preStreamErrorMessage(400, { error: 'Bad input' })).toBe(
      'Bad input'
    );
    expect(preStreamErrorMessage(502, null)).toBe('Request failed (502)');
  });
});

describe('preStreamFailure', () => {
  it('keeps the envelope retryable flag', () => {
    expect(
      preStreamFailure(400, {
        error: { code: 'VALIDATION_FAILED', message: 'x', retryable: false },
      }).retryable
    ).toBe(false);
    expect(
      preStreamFailure(503, {
        error: { code: 'INTERNAL', message: 'x', retryable: true },
      }).retryable
    ).toBe(true);
  });

  it('reads retryability from the status when the body has no flag', () => {
    expect(preStreamFailure(502, '<html>bad gateway</html>').retryable).toBe(
      true
    );
    expect(preStreamFailure(408, null).retryable).toBe(true);
    expect(preStreamFailure(429, { error: 'busy' }).retryable).toBe(true);
    expect(preStreamFailure(403, { error: 'Forbidden' }).retryable).toBe(false);
  });

  it('keeps a localized reason only for known user-facing codes', () => {
    expect(
      preStreamFailure(429, {
        error: {
          code: 'RATE_LIMITED',
          message: 'Bạn đã dùng hết 30 lượt hôm nay.',
          retryable: true,
        },
      }).reason
    ).toBe('Bạn đã dùng hết 30 lượt hôm nay.');
    expect(
      preStreamFailure(422, {
        error: {
          code: 'objectionable_content',
          message: 'This contains language not allowed on Kallo',
          retryable: false,
        },
      })
    ).toEqual({ retryable: false, reason: null });
    expect(
      preStreamFailure(500, {
        error: { code: 'INTERNAL', message: 'db exploded', retryable: true },
      }).reason
    ).toBeNull();
    expect(preStreamFailure(500, { error: 'raw text' }).reason).toBeNull();
  });
});

describe('the used-up daily allowance', () => {
  const daily = {
    error: {
      code: 'RATE_LIMITED',
      message: 'You have used today’s 30 AI meal logs.',
      retryable: true,
      reason: 'daily_limit',
    },
  };

  it('is told apart from every other 429 by its reason', () => {
    expect(classifyPreStreamRefusal(429, daily)).toBe('dailyLimit');
    expect(
      classifyPreStreamRefusal(429, {
        error: { code: 'RATE_LIMITED', message: 'AI is paused' },
      })
    ).toBe('error');
    expect(
      classifyPreStreamRefusal(429, {
        error: { code: 'RATE_LIMITED', reason: 'in_flight' },
      })
    ).toBe('error');
    expect(classifyPreStreamRefusal(503, daily)).toBe('error');
    expect(
      classifyPreStreamRefusal(429, {
        error: { code: 'OCR_RATE_LIMITED', reason: 'daily_limit' },
      })
    ).toBe('error');
  });

  it('is never offered as a retry', () => {
    expect(preStreamFailure(429, daily).retryable).toBe(false);
  });
});
