import { describe, expect, it } from 'vitest';
import { AppError, isAppError } from '@/lib/core/errors/app-error';

// ---------------------------------------------------------------------------
// AppError
// ---------------------------------------------------------------------------

describe('AppError', () => {
  it('stores cause', () => {
    const cause = new Error('root');
    const err = new AppError('TEST', 500, true, 'Wrapper', cause);
    expect(err.cause).toBe(cause);
  });

  it('toJSON returns structured payload', () => {
    const err = new AppError('RATE_LIMITED', 429, true, 'Slow down');
    expect(err.toJSON()).toEqual({
      error: {
        code: 'RATE_LIMITED',
        status: 429,
        retryable: true,
        message: 'Slow down',
        resolution:
          'Wait for Retry-After when present, then retry with backoff.',
      },
    });
  });
});

// ---------------------------------------------------------------------------
// isAppError
// ---------------------------------------------------------------------------

describe('isAppError', () => {
  it('returns false for non-Error values', () => {
    expect(isAppError('string')).toBe(false);
    expect(isAppError(null)).toBe(false);
    expect(isAppError(undefined)).toBe(false);
  });
});
