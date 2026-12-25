import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));

const { apnsSend, fcmSend, createFcmSender } = vi.hoisted(() => {
  const fcmSend = vi.fn();
  return {
    apnsSend: vi.fn(),
    fcmSend,
    createFcmSender: vi.fn(() => ({ send: fcmSend })),
  };
});
vi.mock('@/lib/infra/push/apns', () => ({
  createApnsSender: () => ({ send: apnsSend }),
}));
vi.mock('@/lib/infra/push/fcm', () => ({ createFcmSender }));

import { getPushSender } from '@/lib/infra/push/sender';
import type { PushMessage, PushPlatform } from '@/lib/infra/push/types';

const message = (token: string, platform: PushPlatform): PushMessage => ({
  token,
  platform,
  title: 'Mai',
  body: 'Reacted to your meal',
  data: {},
});
const IPHONE = message('iphone', 'ios');
const PIXEL = message('pixel', 'android');
const IPAD = message('ipad', 'ios');
const MIXED = [IPHONE, PIXEL, IPAD];

const accepted = ({ token }: PushMessage) => ({
  token,
  ok: true,
  shouldPrune: false,
});

function configure({ apns, fcm }: { apns: boolean; fcm: boolean }) {
  vi.stubEnv('APNS_KEY_P8', apns ? 'key' : '');
  vi.stubEnv('APNS_KEY_ID', 'ABC123DEFG');
  vi.stubEnv('APNS_TEAM_ID', 'ZNG57U88R5');
  vi.stubEnv('APNS_BUNDLE_ID', 'com.khoivo.nham');
  vi.stubEnv('FCM_PROJECT_ID', fcm ? 'project-1' : '');
}

describe('getPushSender routing', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    for (const send of [apnsSend, fcmSend]) {
      send.mockImplementation(async (batch: PushMessage[]) =>
        batch.map(accepted)
      );
    }
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it('hands each platform’s messages to its own transport', async () => {
    configure({ apns: true, fcm: true });

    const sender = getPushSender();
    const results = await sender.send(MIXED);

    expect(sender.platforms).toEqual(['ios', 'android']);
    expect(createFcmSender).toHaveBeenCalledWith({ projectId: 'project-1' });
    expect(apnsSend).toHaveBeenCalledWith([IPHONE, IPAD]);
    expect(fcmSend).toHaveBeenCalledWith([PIXEL]);
    expect(results).toHaveLength(3);
    expect(results).toEqual(expect.arrayContaining(MIXED.map(accepted)));
  });

  it('drops Android messages when only APNs is configured', async () => {
    configure({ apns: true, fcm: false });

    const sender = getPushSender();

    expect(sender.platforms).toEqual(['ios']);
    await expect(sender.send(MIXED)).resolves.toEqual(
      [IPHONE, IPAD].map(accepted)
    );
    expect(fcmSend).not.toHaveBeenCalled();
  });

  it('drops iOS messages when only FCM is configured', async () => {
    configure({ apns: false, fcm: true });

    const sender = getPushSender();

    expect(sender.platforms).toEqual(['android']);
    await expect(sender.send(MIXED)).resolves.toEqual([accepted(PIXEL)]);
    expect(apnsSend).not.toHaveBeenCalled();
  });

  it.each([
    { broken: apnsSend, surviving: [PIXEL] },
    { broken: fcmSend, surviving: [IPHONE, IPAD] },
  ])(
    'keeps the other transport’s results when one rejects',
    async ({ broken, surviving }) => {
      vi.spyOn(console, 'error').mockImplementation(() => {});
      configure({ apns: true, fcm: true });
      broken.mockRejectedValue(new Error('transport is down'));

      await expect(getPushSender().send(MIXED)).resolves.toEqual(
        surviving.map(accepted)
      );
    }
  );
});
