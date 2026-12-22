import { describe, expect, it } from 'vitest';
import { fetchWithTimeout } from '@/lib/core/async/fetch-with-timeout';
import { AppError } from '@/lib/core/errors/app-error';

describe('fetchWithTimeout', () => {
  it('passes AbortSignal to fn', async () => {
    let receivedSignal: AbortSignal | undefined;
    await fetchWithTimeout(
      async (signal) => {
        receivedSignal = signal;
        return 'done';
      },
      5000,
      'test-signal'
    );
    expect(receivedSignal).toBeInstanceOf(AbortSignal);
    expect(receivedSignal?.aborted).toBe(false);
  });

  it('throws PIPELINE_TIMEOUT even when fn ignores AbortSignal', async () => {
    const startedAt = Date.now();
    const promise = fetchWithTimeout(
      async () =>
        new Promise((resolve) => {
          setTimeout(() => resolve('late'), 5000);
        }),
      50,
      'test-non-abort-aware'
    );

    await expect(promise).rejects.toThrow(AppError);
    await expect(promise).rejects.toMatchObject({ code: 'PIPELINE_TIMEOUT' });
    expect(Date.now() - startedAt).toBeLessThan(1000);
  });
});
