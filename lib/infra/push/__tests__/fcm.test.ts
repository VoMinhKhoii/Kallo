import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));

import { createFcmSender, resetFcmState } from '@/lib/infra/push/fcm';
import type { PushMessage } from '@/lib/infra/push/types';

const SEND_URL =
  'https://fcm.googleapis.com/v1/projects/project-1/messages:send';
const METADATA_URL =
  'http://metadata.google.internal/computeMetadata/v1/instance/service-accounts/default/token';
const DEVICE = 'cT9x_Zk-Q2a:APA91bH-device';
const SECRET_BODY = 'Two eggs and toast';

const fetchMock = vi.fn<typeof fetch>();
const errors = vi.fn();
let sendReplies: (() => Response | Promise<Response>)[];
let metadataReply: () => Response | Promise<Response>;
let issued: number;

function message(overrides: Partial<PushMessage> = {}): PushMessage {
  return {
    token: DEVICE,
    platform: 'android',
    title: 'Mai',
    body: SECRET_BODY,
    data: { type: 'share.reaction' },
    ...overrides,
  };
}

function fcmError(status: number, errorCode?: string) {
  return () =>
    Response.json(
      {
        error: {
          code: status,
          message: `about ${DEVICE}`,
          status: 'SOME_STATUS',
          details: [
            { '@type': 'type.googleapis.com/google.rpc.BadRequest' },
            ...(errorCode
              ? [
                  {
                    '@type':
                      'type.googleapis.com/google.firebase.fcm.v1.FcmError',
                    errorCode,
                  },
                ]
              : []),
          ],
        },
      },
      { status }
    );
}

const callsTo = (url: string) =>
  fetchMock.mock.calls.filter(([target]) => target === url);
const sentHeaders = (index: number) =>
  callsTo(SEND_URL)[index][1]?.headers as Record<string, string>;
const sentBody = (index: number) =>
  JSON.parse(String(callsTo(SEND_URL)[index][1]?.body));

const sender = createFcmSender({ projectId: 'project-1' });

describe('createFcmSender', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    resetFcmState();
    sendReplies = [];
    issued = 0;
    metadataReply = () => {
      issued += 1;
      return Response.json({
        access_token: `access-${issued}`,
        expires_in: 3600,
        token_type: 'Bearer',
      });
    };
    errors.mockReset();
    fetchMock.mockReset();
    fetchMock.mockImplementation(async (url) => {
      if (url === METADATA_URL) return metadataReply();
      const reply = sendReplies.shift();
      return reply ? reply() : Response.json({ name: 'projects/1/messages/1' });
    });
    vi.stubGlobal('fetch', fetchMock);
    vi.spyOn(console, 'error').mockImplementation(errors);
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('posts the full data-only message', async () => {
    const results = await sender.send([
      message({
        data: { type: 'chat.message', targetType: 'chat_group', targetId: 'g' },
        collapseKey: 'chat:g',
        category: 'REMINDER_LOG',
        conversationId: 'chat:g',
        badge: 3,
        sender: {
          id: 'mai-id',
          name: 'Mai',
          avatarUrl: 'https://avatars.test/mai.jpg',
          tintKey: 'mai',
        },
      }),
    ]);

    expect(results).toEqual([{ token: DEVICE, ok: true, shouldPrune: false }]);
    expect(callsTo(SEND_URL)).toHaveLength(1);
    expect(callsTo(SEND_URL)[0][1]?.method).toBe('POST');
    expect(sentHeaders(0)).toEqual({
      authorization: 'Bearer access-1',
      'content-type': 'application/json',
    });
    expect(sentBody(0)).toEqual({
      message: {
        token: DEVICE,
        android: { priority: 'HIGH', ttl: '0s' },
        data: {
          type: 'chat.message',
          targetType: 'chat_group',
          targetId: 'g',
          n_title: 'Mai',
          n_body: SECRET_BODY,
          n_tag: 'chat:g',
          n_category: 'REMINDER_LOG',
          n_conversation_id: 'chat:g',
          n_sender_id: 'mai-id',
          n_sender_name: 'Mai',
          n_sender_avatar_url: 'https://avatars.test/mai.jpg',
          n_sender_tint_key: 'mai',
        },
      },
    });
  });

  it('omits every presentation key the message has no value for', async () => {
    await sender.send([message({ title: '' })]);

    expect(sentBody(0).message.data).toEqual({
      type: 'share.reaction',
      n_body: SECRET_BODY,
    });
  });

  it('makes no request for an empty batch', async () => {
    await expect(sender.send([])).resolves.toEqual([]);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('asks the metadata server for its token with the required header', async () => {
    await sender.send([message()]);

    expect(callsTo(METADATA_URL)[0][1]?.headers).toEqual({
      'Metadata-Flavor': 'Google',
    });
  });

  it('reuses the token until a minute before it expires', async () => {
    const start = Date.now();
    await sender.send([message()]);
    vi.setSystemTime(start + 3539_000);
    await sender.send([message()]);
    expect(callsTo(METADATA_URL)).toHaveLength(1);

    vi.setSystemTime(start + 3540_000);
    await sender.send([message()]);

    expect(callsTo(METADATA_URL)).toHaveLength(2);
    expect(sentHeaders(2).authorization).toBe('Bearer access-2');
  });

  it('shares one token request between concurrent sends', async () => {
    await Promise.all([sender.send([message()]), sender.send([message()])]);

    expect(callsTo(METADATA_URL)).toHaveLength(1);
    expect(callsTo(SEND_URL)).toHaveLength(2);
  });

  it('drops the cached token on a 401 and keeps the registration', async () => {
    sendReplies = [fcmError(401)];

    await expect(sender.send([message()])).resolves.toEqual([
      { token: DEVICE, ok: false, shouldPrune: false },
    ]);
    await sender.send([message()]);

    expect(sentHeaders(1).authorization).toBe('Bearer access-2');
  });

  it('keeps a newer token when a send with the old one answers 401 late', async () => {
    let answerLate: (response: Response) => void = () => {};
    sendReplies = [
      () =>
        new Promise<Response>((resolve) => {
          answerLate = resolve;
        }),
      fcmError(401),
    ];
    const late = sender.send([message()]);
    await vi.waitFor(() => expect(callsTo(SEND_URL)).toHaveLength(1));
    await sender.send([message()]);
    await sender.send([message()]);

    answerLate(fcmError(401)());
    await late;
    await sender.send([message()]);

    expect(callsTo(METADATA_URL)).toHaveLength(2);
    expect(sentHeaders(3).authorization).toBe('Bearer access-2');
  });

  it('fails the whole batch, unpruned, when no token can be had, then recovers', async () => {
    const working = metadataReply;
    metadataReply = () => new Response('nope', { status: 500 });

    await expect(
      sender.send([message({ token: 'a' }), message({ token: 'b' })])
    ).resolves.toEqual([
      { token: 'a', ok: false, shouldPrune: false },
      { token: 'b', ok: false, shouldPrune: false },
    ]);
    expect(callsTo(SEND_URL)).toHaveLength(0);

    metadataReply = working;
    await expect(sender.send([message()])).resolves.toMatchObject([
      { ok: true },
    ]);
  });

  it.each([
    [404, 'UNREGISTERED', true],
    [403, 'SENDER_ID_MISMATCH', false],
    [404, undefined, false],
    [400, 'UNREGISTERED', false],
    [400, 'INVALID_ARGUMENT', false],
    [401, 'THIRD_PARTY_AUTH_ERROR', false],
    [403, undefined, false],
    [429, 'QUOTA_EXCEEDED', false],
    [500, 'INTERNAL', false],
    [503, 'UNAVAILABLE', false],
  ])('on %i %s sets shouldPrune to %s', async (status, code, shouldPrune) => {
    sendReplies = [fcmError(status, code)];

    await expect(sender.send([message()])).resolves.toEqual([
      { token: DEVICE, ok: false, shouldPrune },
    ]);
  });

  it('keeps the row when the error body is not JSON', async () => {
    sendReplies = [() => new Response('<html>Not found', { status: 404 })];

    await expect(sender.send([message()])).resolves.toEqual([
      { token: DEVICE, ok: false, shouldPrune: false },
    ]);
  });

  it('returns one result per message when some requests fail outright', async () => {
    sendReplies = [
      () => Response.json({}),
      () => Promise.reject(new TypeError('fetch failed')),
      fcmError(404, 'UNREGISTERED'),
    ];

    await expect(
      sender.send(['a', 'b', 'c'].map((token) => message({ token })))
    ).resolves.toEqual([
      { token: 'a', ok: true, shouldPrune: false },
      { token: 'b', ok: false, shouldPrune: false },
      { token: 'c', ok: false, shouldPrune: true },
    ]);
  });

  it('gives every request a ten-second timeout', async () => {
    const timeout = vi.spyOn(AbortSignal, 'timeout');

    await sender.send([message()]);

    expect(timeout.mock.calls).toEqual([[10_000], [10_000]]);
    for (const [, init] of fetchMock.mock.calls) {
      expect(init?.signal).toBeInstanceOf(AbortSignal);
    }
  });

  it('never logs a device token or what the message says', async () => {
    sendReplies = [
      fcmError(400, 'INVALID_ARGUMENT'),
      () => Promise.reject(new TypeError('fetch failed')),
    ];

    await sender.send([message(), message()]);

    const logged = errors.mock.calls.flat().map(String).join('\n');
    expect(logged).toContain('INVALID_ARGUMENT');
    expect(logged).not.toContain(DEVICE);
    expect(logged).not.toContain(SECRET_BODY);
  });
});
