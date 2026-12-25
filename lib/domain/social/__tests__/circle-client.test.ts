import { describe, expect, it, vi } from 'vitest';
import { request } from '@/lib/api/client-fetch';
import { ApiError } from '@/lib/core/errors/client';
import { fetchShareThread } from '@/lib/domain/social/circle-client';

vi.mock('@/lib/api/client-fetch', () => ({ request: vi.fn() }));

describe('fetchShareThread', () => {
  it.each([401, 403, 404])(
    'replaces a previously readable thread with null on %s',
    async (status) => {
      vi.mocked(request).mockRejectedValueOnce(
        new ApiError('NOT_FOUND', status, false)
      );
      await expect(fetchShareThread('post')).resolves.toBeNull();
    }
  );

  it('keeps a temporary outage distinct from a missing post', async () => {
    const error = new ApiError('INTERNAL', 503, true);
    vi.mocked(request).mockRejectedValueOnce(error);
    await expect(fetchShareThread('post')).rejects.toBe(error);
  });
});
