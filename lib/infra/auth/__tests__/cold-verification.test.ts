import { generateKeyPairSync, sign } from 'node:crypto';
import { createClient, type Session } from '@supabase/supabase-js';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import {
  preloadSigningKeys,
  resetSigningKeysForTests,
} from '@/lib/infra/auth/signing-keys/signing-keys';
import { verifyUser } from '@/lib/infra/auth/verified-user';
import { createFakeDb } from '@/lib/infra/db/__fixtures__/fake-db';

const { publicKey, privateKey } = generateKeyPairSync('ec', {
  namedCurve: 'P-256',
});
const key = {
  ...publicKey.export({ format: 'jwk' }),
  kid: 'cold',
  alg: 'ES256',
};
const encode = (value: unknown) =>
  Buffer.from(JSON.stringify(value)).toString('base64url');
const payload = [
  encode({ alg: key.alg, kid: key.kid }),
  encode({
    sub: 'u1',
    session_id: 's1',
    exp: Math.floor(Date.now() / 1000) + 3600,
  }),
].join('.');
const signature = sign('sha256', Buffer.from(payload), {
  key: privateKey,
  dsaEncoding: 'ieee-p1363',
});
const jwt = [payload, signature.toString('base64url')].join('.');
const keys = () => Response.json({ keys: [key] });
const fetchKeys = vi.fn(async () => keys());

function client() {
  return createClient('https://example.supabase.co', 'key', {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      storageKey: crypto.randomUUID(),
    },
    global: { fetch: fetchKeys },
  });
}

function database() {
  const fake = createFakeDb();
  fake.queueExecute([{ id: 'u1', created_at: '2026-01-01' }]);
  return fake.db;
}

beforeEach(() => {
  resetSigningKeysForTests();
  vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'https://example.supabase.co');
  vi.stubGlobal('fetch', fetchKeys);
  vi.spyOn(console, 'warn').mockImplementation(() => {});
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  fetchKeys.mockReset();
});

it('shares one cold JWKS fetch for seven independent bearer clients', async () => {
  const users = await Promise.all(
    Array.from({ length: 7 }, () => verifyUser(client(), database(), jwt))
  );
  expect(users.map((user) => user?.id)).toEqual(Array(7).fill('u1'));
  expect(fetchKeys).toHaveBeenCalledTimes(1);
});

it('retries on cookie demand after both boot attempts time out', async () => {
  const timeout = vi.spyOn(AbortSignal, 'timeout');
  const failure = new DOMException('slow boot', 'TimeoutError');
  fetchKeys.mockRejectedValueOnce(failure).mockRejectedValueOnce(failure);
  await preloadSigningKeys();
  const web = client();
  vi.spyOn(web.auth, 'getSession').mockResolvedValue({
    data: { session: { access_token: jwt } as Session },
    error: null,
  });
  expect((await verifyUser(web, database()))?.id).toBe('u1');
  expect(timeout).toHaveBeenCalledWith(6000);
  expect(fetchKeys).toHaveBeenCalledTimes(3);
  expect(web.auth.getSession).toHaveBeenCalledTimes(1);
});

it('returns signed out without starting or joining a key load', async () => {
  expect(await verifyUser(client(), database())).toBeNull();
  expect(fetchKeys).not.toHaveBeenCalled();
  const pending = Promise.withResolvers<Response>();
  fetchKeys.mockReturnValueOnce(pending.promise);
  const boot = preloadSigningKeys();
  expect(await verifyUser(client(), database())).toBeNull();
  pending.resolve(keys());
  await boot;
  expect(fetchKeys).toHaveBeenCalledTimes(1);
});

it('lets auth-js verify with its own fetch after a shared 503', async () => {
  fetchKeys.mockResolvedValueOnce(new Response(null, { status: 503 }));
  expect((await verifyUser(client(), database(), jwt))?.id).toBe('u1');
  expect(fetchKeys).toHaveBeenCalledTimes(2);
});
