// Sender resolution is the last thing that runs before a push leaves the
// process, and it runs inside an `after()` callback on a request that already
// succeeded. So it may not throw — not for missing APNs credentials, and not
// for a malformed signing key. Both leave iOS without a transport.

import { generateKeyPairSync } from 'node:crypto';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));

import { getPushSender } from '@/lib/infra/push/sender';
import type { PushMessage } from '@/lib/infra/push/types';

const MESSAGE: PushMessage = {
  token: 't',
  platform: 'ios',
  title: 'Kallo',
  body: 'hi',
  data: {},
};

function stubIdentity() {
  vi.stubEnv('APNS_KEY_ID', 'ABC123DEFG');
  vi.stubEnv('APNS_TEAM_ID', 'ZNG57U88R5');
  vi.stubEnv('APNS_BUNDLE_ID', 'com.khoivo.nham');
}

describe('getPushSender', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it('drops iOS messages when APNs is not configured', async () => {
    vi.stubEnv('APNS_KEY_P8', '');
    vi.stubEnv('APNS_KEY_ID', '');

    await expect(getPushSender().send([MESSAGE])).resolves.toEqual([]);
  });

  it('drops iOS messages when only part of the identity is set', async () => {
    stubIdentity();
    vi.stubEnv('APNS_KEY_P8', '');

    await expect(getPushSender().send([MESSAGE])).resolves.toEqual([]);
  });

  it('turns iOS off instead of throwing on a malformed .p8', async () => {
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
    stubIdentity();
    vi.stubEnv('APNS_KEY_P8', '-----BEGIN PRIVATE KEY-----\nnot-a-key\n');

    // Resolution itself must not throw — it runs inside after().
    const sender = getPushSender();

    await expect(sender.send([MESSAGE])).resolves.toEqual([]);
    expect(errors).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['RSA', () => generateKeyPairSync('rsa', { modulusLength: 2048 })],
    ['Ed25519', () => generateKeyPairSync('ed25519')],
    ['EC P-384', () => generateKeyPairSync('ec', { namedCurve: 'P-384' })],
  ])(
    'turns iOS off for a valid PKCS#8 key APNs cannot use (%s)',
    async (_, make) => {
      vi.spyOn(console, 'error').mockImplementation(() => {});
      stubIdentity();
      vi.stubEnv(
        'APNS_KEY_P8',
        make().privateKey.export({ type: 'pkcs8', format: 'pem' }).toString()
      );

      const sender = getPushSender();

      expect(sender.platforms).toEqual([]);
      await expect(sender.send([MESSAGE])).resolves.toEqual([]);
    }
  );

  it('builds the real sender when the identity and a valid key are set', () => {
    stubIdentity();
    const { privateKey } = generateKeyPairSync('ec', { namedCurve: 'P-256' });
    vi.stubEnv(
      'APNS_KEY_P8',
      privateKey.export({ type: 'pkcs8', format: 'pem' }).toString()
    );

    const sender = getPushSender();

    // Delivery mechanics are covered in apns.test.ts; here it is enough that
    // a valid configuration gives iOS a transport.
    expect(sender.platforms).toEqual(['ios']);
  });
});
