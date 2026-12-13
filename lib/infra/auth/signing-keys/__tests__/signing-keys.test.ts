import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  ensureSigningKeys,
  preloadSigningKeys,
  REFRESH_AFTER_MS,
  RETRY_AFTER_FAILURE_MS,
  resetSigningKeysForTests,
  signingKeys,
} from '@/lib/infra/auth/signing-keys/signing-keys';

const KEY_A = { kty: 'EC', kid: 'a', key_ops: ['verify'] };
const KEY_B = { kty: 'EC', kid: 'b', key_ops: ['verify'] };

function jwksResponse(keys: unknown[]) {
  return new Response(JSON.stringify({ keys }), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  });
}

const fetchMock = vi.fn();

beforeEach(() => {
  resetSigningKeysForTests();
  fetchMock.mockReset();
  vi.stubGlobal('fetch', fetchMock);
  vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'https://ref.supabase.co');
  vi.spyOn(console, 'warn').mockImplementation(() => {});
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe('signingKeys', () => {
  it('recovers a boot timeout before a visitor needs the keys', async () => {
    fetchMock
      .mockRejectedValueOnce(new DOMException('slow boot', 'TimeoutError'))
      .mockResolvedValueOnce(jwksResponse([KEY_A]));
    await preloadSigningKeys();
    expect(signingKeys()).toEqual({ keys: [KEY_A] });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('shares one bounded boot retry without extending the first request', async () => {
    const timeout = new DOMException('slow boot', 'TimeoutError');
    const retry = Promise.withResolvers<Response>();
    fetchMock.mockRejectedValueOnce(timeout).mockReturnValueOnce(retry.promise);
    const boot = preloadSigningKeys();
    const first = ensureSigningKeys();
    expect(await first).toBeUndefined();
    expect(fetchMock).toHaveBeenCalledTimes(2);
    const joined = ensureSigningKeys();
    retry.reject(timeout);
    await boot;
    expect(await joined).toBeUndefined();
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('hands out the keys loaded at boot, without fetching again', async () => {
    fetchMock.mockResolvedValue(jwksResponse([KEY_A]));
    await preloadSigningKeys(0);

    expect(signingKeys(1000)).toEqual({ keys: [KEY_A] });
    expect(signingKeys(2000)).toEqual({ keys: [KEY_A] });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0][0]).toBe(
      'https://ref.supabase.co/auth/v1/.well-known/jwks.json'
    );
  });

  it('refreshes stale keys in the background while serving the old ones', async () => {
    fetchMock.mockResolvedValueOnce(jwksResponse([KEY_A]));
    await preloadSigningKeys(0);

    fetchMock.mockResolvedValueOnce(jwksResponse([KEY_A, KEY_B]));
    expect(signingKeys(REFRESH_AFTER_MS + 1)).toEqual({ keys: [KEY_A] });
    await vi.waitFor(() =>
      expect(signingKeys(REFRESH_AFTER_MS + 2)).toEqual({
        keys: [KEY_A, KEY_B],
      })
    );
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('keeps the keys it has when a refresh fails', async () => {
    fetchMock.mockResolvedValueOnce(jwksResponse([KEY_A]));
    await preloadSigningKeys(0);

    fetchMock.mockRejectedValueOnce(new TypeError('fetch failed'));
    await preloadSigningKeys(REFRESH_AFTER_MS + 1);

    expect(signingKeys(REFRESH_AFTER_MS + 2)).toEqual({ keys: [KEY_A] });
  });

  it('backs off after a failed refresh while serving held keys', async () => {
    fetchMock.mockResolvedValueOnce(jwksResponse([KEY_A]));
    await preloadSigningKeys(0);
    const stale = REFRESH_AFTER_MS + 1;
    fetchMock.mockResolvedValueOnce(new Response('down', { status: 503 }));
    await preloadSigningKeys(stale);
    expect(signingKeys(stale + RETRY_AFTER_FAILURE_MS - 1)).toEqual({
      keys: [KEY_A],
    });
    expect(fetchMock).toHaveBeenCalledTimes(2);

    fetchMock.mockResolvedValueOnce(jwksResponse([KEY_B]));
    await preloadSigningKeys(stale + RETRY_AFTER_FAILURE_MS);
    expect(signingKeys(stale + RETRY_AFTER_FAILURE_MS)).toEqual({
      keys: [KEY_B],
    });
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it('shares the keys between separately bundled copies of this module', async () => {
    // Next bundles instrumentation.ts apart from the routes: the boot preload
    // runs in one module copy and requests read another.
    fetchMock.mockResolvedValue(jwksResponse([KEY_A]));
    vi.resetModules();
    const bootCopy = await import('@/lib/infra/auth/signing-keys/signing-keys');
    vi.resetModules();
    const routeCopy = await import(
      '@/lib/infra/auth/signing-keys/signing-keys'
    );
    expect(routeCopy).not.toBe(bootCopy);

    const boot = bootCopy.preloadSigningKeys();
    const route = routeCopy.ensureSigningKeys();
    await boot;
    expect(await route).toEqual({ keys: [KEY_A] });

    expect(routeCopy.signingKeys(1)).toEqual({ keys: [KEY_A] });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('treats an empty key set as a failed load', async () => {
    fetchMock.mockResolvedValueOnce(jwksResponse([]));
    await preloadSigningKeys(0);

    expect(signingKeys(1)).toBeUndefined();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
