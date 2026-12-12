// What this pins is the contract between the notification domain and a device:
// which tokens get loaded, whose locale decides the words, what the data
// payload the Flutter client parses actually contains, which registrations get
// deleted afterwards — and, above all, that none of it can ever throw. Push
// runs in an `after()` callback on the back of a committed transaction; a
// rejection there is an unhandled error on a request that already succeeded.

import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));

// Push copy renders through next-intl's server-side translator; the global
// key-echoing double would make every asserted body a key.
vi.unmock('next-intl');

const { mockSelect, mockDelete, mockUpdate, mockAssertRateLimit } = vi.hoisted(
  () => ({
    mockSelect: vi.fn(),
    mockDelete: vi.fn(),
    mockUpdate: vi.fn(),
    mockAssertRateLimit: vi.fn(),
  })
);
vi.mock('@/lib/infra/db/client', () => ({
  db: { select: mockSelect, delete: mockDelete, update: mockUpdate },
}));
// The global fan-out budget (`pushGlobalHourly`) admits by default here; one
// case rejects it to prove the fan-out is SKIPPED (not blocked, never thrown).
vi.mock('@/lib/infra/rate-limit/limiter/limiter', () => ({
  assertRateLimit: mockAssertRateLimit,
}));

// The storage read cap and avatar domain are avatar-url.ts's own concern; here
// a path just has to become SOME public URL so precedence is observable.
vi.mock('@/lib/domain/social/identity/avatar-url', () => ({
  avatarUrlFor: (path: string | null) =>
    path ? `https://avatars.test/${path}` : null,
}));

import {
  sendChatMessagePush,
  sendNotificationPush,
} from '@/lib/domain/notifications/push';
// The copy itself is pinned against the shipped catalogue in push-copy.test.ts;
// referencing it here keeps these assertions about WHICH locale reached WHICH
// device, with no second copy of the sentences to drift.
import { pushCopy } from '@/lib/domain/notifications/push-copy';
import { HOSTILE_AVATAR_URLS } from '@/lib/domain/social/identity/__tests__/hostile-avatar-urls';
import type {
  PushMessage,
  PushSender,
  PushSendResult,
} from '@/lib/infra/push/types';

const OWNER = 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11';
const FRIEND = 'b1ffcd00-ad1c-4ff9-8c7e-7ccace491b22';
const GROUP = 'c2aade11-be2d-4aa0-8d8f-8ddbdf502c33';

/** Every select in this module is `.select().from().where()`, except the actor
 *  profile lookup which adds `.limit()`; one queue serves both. A queue that
 *  runs dry answers `[]`, which is an actor with no profile row. */
/** Every WHERE clause handed to a queued select, in call order. */
const selectWheres: unknown[] = [];

function queueSelects(...rowSets: unknown[][]) {
  const queue = [...rowSets];
  selectWheres.length = 0;
  mockSelect.mockImplementation(() => {
    const rows = queue.shift() ?? [];
    const query = {
      from: vi.fn(() => query),
      where: vi.fn((clause: unknown) => {
        selectWheres.push(clause);
        return Object.assign(Promise.resolve(rows), query);
      }),
      limit: vi.fn(() => Promise.resolve(rows)),
    };
    return query;
  });
}

/** Column names and bound values reachable inside a Drizzle SQL clause. */
function clauseAtoms(clause: unknown, out: string[] = []): string[] {
  if (!clause || typeof clause !== 'object') return out;
  const node = clause as {
    queryChunks?: unknown[];
    name?: string;
    value?: unknown;
  };
  if (typeof node.name === 'string') out.push(`col:${node.name}`);
  if ('value' in node && typeof node.value === 'string') {
    out.push(`val:${node.value}`);
  }
  for (const chunk of node.queryChunks ?? []) clauseAtoms(chunk, out);
  return out;
}

function capturingDelete() {
  const wheres: unknown[] = [];
  mockDelete.mockImplementation(() => ({
    where: vi.fn((clause: unknown) => {
      wheres.push(clause);
      return Promise.resolve(undefined);
    }),
  }));
  return wheres;
}

function fakeSender(results: (messages: PushMessage[]) => PushSendResult[]) {
  const sent: PushMessage[][] = [];
  const sender: PushSender = {
    send: vi.fn(async (messages: PushMessage[]) => {
      sent.push(messages);
      return results(messages);
    }),
  };
  return { sender, sent };
}

const allOk = (messages: PushMessage[]) =>
  messages.map((message) => ({
    token: message.token,
    ok: true,
    shouldPrune: false,
  }));

describe('sendNotificationPush', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockAssertRateLimit.mockReset();
    mockDelete.mockImplementation(() => ({
      where: vi.fn().mockResolvedValue(undefined),
    }));
    mockUpdate.mockImplementation(() => ({
      set: vi.fn(() => ({ where: vi.fn().mockResolvedValue(undefined) })),
    }));
  });

  it('does nothing at all without recipients', async () => {
    const { sender } = fakeSender(allOk);

    await sendNotificationPush(
      [],
      { type: 'share.reaction', actor: { id: FRIEND } },
      sender
    );

    expect(mockSelect).not.toHaveBeenCalled();
    expect(sender.send).not.toHaveBeenCalled();
  });

  it('stops before the sender when nobody has a registered device', async () => {
    queueSelects([]);
    const { sender } = fakeSender(allOk);

    await sendNotificationPush(
      [OWNER],
      { type: 'share.reaction', actor: { id: FRIEND } },
      sender
    );

    expect(sender.send).not.toHaveBeenCalled();
    // And it spends NOTHING from the hourly fan-out budget. Most events notify
    // nobody with a phone, so charging before the token read made the budget
    // count recipients rather than pushes — the ceiling was reached by traffic
    // that never sent one.
    expect(mockAssertRateLimit).not.toHaveBeenCalled();
  });

  it('builds one message per device in that device owner’s locale', async () => {
    queueSelects(
      [
        { userId: OWNER, token: 'owner-phone' },
        { userId: OWNER, token: 'owner-tablet' },
        { userId: FRIEND, token: 'friend-phone' },
      ],
      [
        { userId: OWNER, preferredLocale: 'vi' },
        { userId: FRIEND, preferredLocale: 'en' },
      ]
    );
    const { sender, sent } = fakeSender(allOk);

    await sendNotificationPush(
      [OWNER, FRIEND],
      { type: 'share.reaction', actor: { id: FRIEND, name: 'Mai' } },
      sender
    );

    const reaction = (locale: 'en' | 'vi') =>
      pushCopy('share.reaction', locale, { actorName: 'Mai' }).body;
    expect(sent[0].map((message) => message.body)).toEqual([
      reaction('vi'),
      reaction('vi'),
      reaction('en'),
    ]);
    // Both locales really are distinct — otherwise the routing above proves
    // nothing.
    expect(reaction('vi')).not.toBe(reaction('en'));
    // The actor titles the push in every locale; iOS puts their face beside it.
    expect(sent[0].every((message) => message.title === 'Mai')).toBe(true);
  });

  it('falls back to English when the profile carries no locale', async () => {
    queueSelects(
      [{ userId: OWNER, token: 'owner-phone' }],
      [{ userId: OWNER, preferredLocale: null }]
    );
    const { sender, sent } = fakeSender(allOk);

    await sendNotificationPush(
      [OWNER],
      { type: 'friend.joined', actor: { id: FRIEND, name: 'Mai' } },
      sender
    );

    expect(sent[0][0].body).toBe(
      pushCopy('friend.joined', 'en', { actorName: 'Mai' }).body
    );
  });

  it('resolves the actor name from the profile when none was passed', async () => {
    queueSelects(
      [{ userId: OWNER, token: 'owner-phone' }],
      [{ userId: OWNER, preferredLocale: 'en' }],
      [{ displayName: null, handle: 'mai' }]
    );
    const { sender, sent } = fakeSender(allOk);

    await sendNotificationPush(
      [OWNER],
      { type: 'share.logged', actor: { id: FRIEND } },
      sender
    );

    // The handle stood in for a missing display name, resolved post-commit.
    expect(sent[0][0].title).toBe('mai');
    expect(sent[0][0].sender?.name).toBe('mai');
  });

  it('sends the flat string data payload and the group key as collapse key', async () => {
    queueSelects(
      [{ userId: OWNER, token: 'owner-phone' }],
      [{ userId: OWNER, preferredLocale: 'en' }]
    );
    const { sender, sent } = fakeSender(allOk);

    await sendNotificationPush(
      [OWNER],
      {
        type: 'group.added',
        actor: { id: FRIEND, name: 'Mai' },
        data: { groupName: 'Trip' },
        targetType: 'chat_group',
        targetId: GROUP,
        notificationId: 'notif-1',
        groupKey: `group.added:${GROUP}`,
      },
      sender
    );

    expect(sent[0][0]).toEqual({
      token: 'owner-phone',
      title: 'Mai',
      body: pushCopy('group.added', 'en', {
        actorName: 'Mai',
        groupName: 'Trip',
      }).body,
      sender: { id: FRIEND, name: 'Mai' },
      conversationId: `person:${FRIEND}`,
      data: {
        type: 'group.added',
        targetType: 'chat_group',
        targetId: GROUP,
        notificationId: 'notif-1',
      },
      collapseKey: `group.added:${GROUP}`,
    });
  });

  // The share id is what a tap opens: `/circle/<objectId>`. It rides the same
  // flat all-strings map, so it must survive as a string next to `type`.
  it('carries the share id through as objectType/objectId', async () => {
    queueSelects(
      [{ userId: OWNER, token: 'owner-phone' }],
      [{ userId: OWNER, preferredLocale: 'en' }]
    );
    const { sender, sent } = fakeSender(allOk);

    await sendNotificationPush(
      [OWNER],
      {
        type: 'share.reply',
        actor: { id: FRIEND, name: 'Mai' },
        objectType: 'share',
        objectId: 'share-1',
        groupKey: 'share.reply:share-1',
      },
      sender
    );

    expect(sent[0][0].data).toEqual({
      type: 'share.reply',
      objectType: 'share',
      objectId: 'share-1',
    });
  });

  it('names the actor as the sender, with their uploaded photo first', async () => {
    queueSelects(
      [{ userId: OWNER, token: 'owner-phone' }],
      [{ userId: OWNER, preferredLocale: 'en' }],
      [
        {
          displayName: 'Mai',
          handle: 'mai',
          avatarPath: `${FRIEND}/face.jpg`,
          avatarUrl: 'https://lh3.googleusercontent.com/mai',
        },
      ]
    );
    const { sender, sent } = fakeSender(allOk);

    await sendNotificationPush(
      [OWNER],
      { type: 'share.reaction', actor: { id: FRIEND } },
      sender
    );

    // Same precedence as the in-app identity: the upload beats the OAuth photo.
    expect(sent[0][0].sender).toEqual({
      id: FRIEND,
      name: 'Mai',
      avatarUrl: `https://avatars.test/${FRIEND}/face.jpg`,
      // No seed: the handle tints the disc, exactly as the in-app avatar does.
      tintKey: 'mai',
    });
  });

  it('falls back to the OAuth picture, and never hands the device http', async () => {
    queueSelects(
      [
        { userId: OWNER, token: 'owner-phone' },
        { userId: FRIEND, token: 'friend-phone' },
      ],
      [],
      [
        {
          displayName: 'Mai',
          handle: 'mai',
          avatarPath: null,
          avatarUrl: 'https://lh3.googleusercontent.com/mai',
        },
      ]
    );
    const { sender, sent } = fakeSender(allOk);
    await sendNotificationPush(
      [OWNER, FRIEND],
      { type: 'share.reply', actor: { id: FRIEND } },
      sender
    );
    expect(sent[0][0].sender?.avatarUrl).toBe(
      'https://lh3.googleusercontent.com/mai'
    );

    queueSelects(
      [{ userId: OWNER, token: 'owner-phone' }],
      [],
      [
        {
          displayName: 'Mai',
          avatarSeed: 'seed-1',
          handle: 'mai',
          avatarPath: null,
          avatarUrl: 'http://x/mai',
        },
      ]
    );
    await sendNotificationPush(
      [OWNER],
      { type: 'share.reply', actor: { id: FRIEND } },
      sender
    );
    // ATS would refuse it; the device draws initials instead.
    expect(sent[1][0].sender).toEqual({
      id: FRIEND,
      name: 'Mai',
      tintKey: 'seed-1',
    });
  });

  it.each(
    Object.entries(HOSTILE_AVATAR_URLS)
  )('never hands the device a stored picture with %s', async (_, url) => {
    queueSelects(
      [{ userId: OWNER, token: 'owner-phone' }],
      [],
      [{ displayName: 'Mai', handle: 'mai', avatarPath: null, avatarUrl: url }]
    );
    const { sender, sent } = fakeSender(allOk);

    await sendNotificationPush(
      [OWNER],
      { type: 'share.reply', actor: { id: FRIEND } },
      sender
    );

    expect(sent[0][0].sender).toEqual({
      id: FRIEND,
      name: 'Mai',
      tintKey: 'mai',
    });
  });

  it('keeps a producer-supplied name over the profile’s', async () => {
    queueSelects(
      [{ userId: OWNER, token: 'owner-phone' }],
      [],
      [{ displayName: 'Old name', handle: 'mai', avatarPath: null }]
    );
    const { sender, sent } = fakeSender(allOk);

    await sendNotificationPush(
      [OWNER],
      { type: 'share.reply', actor: { id: FRIEND, name: 'Mai' } },
      sender
    );

    expect(sent[0][0].title).toBe('Mai');
  });

  it('emits no object keys for an event that has no object', async () => {
    queueSelects(
      [{ userId: OWNER, token: 'owner-phone' }],
      [{ userId: OWNER, preferredLocale: 'en' }]
    );
    const { sender, sent } = fakeSender(allOk);

    await sendNotificationPush(
      [OWNER],
      { type: 'friend.joined', actor: { id: FRIEND, name: 'Mai' } },
      sender
    );

    expect(sent[0][0].data).toEqual({ type: 'friend.joined' });
  });

  it('deletes exactly the registrations the sender says are dead', async () => {
    queueSelects(
      [
        { userId: OWNER, token: 'live' },
        { userId: OWNER, token: 'dead' },
      ],
      [{ userId: OWNER, preferredLocale: 'en' }]
    );
    const wheres = capturingDelete();
    const { sender } = fakeSender((messages) =>
      messages.map((message) => ({
        token: message.token,
        ok: message.token === 'live',
        shouldPrune: message.token === 'dead',
      }))
    );

    await sendNotificationPush(
      [OWNER],
      { type: 'share.reply', actor: { id: FRIEND } },
      sender
    );

    expect(mockDelete).toHaveBeenCalledTimes(1);
    expect(wheres).toHaveLength(1);
  });

  it('does not touch the table when every token survived', async () => {
    queueSelects(
      [{ userId: OWNER, token: 'live' }],
      [{ userId: OWNER, preferredLocale: 'en' }]
    );
    const { sender } = fakeSender(allOk);

    await sendNotificationPush(
      [OWNER],
      { type: 'share.reply', actor: { id: FRIEND } },
      sender
    );

    expect(mockDelete).not.toHaveBeenCalled();
  });

  it('stamps last_pushed_at on the devices APNs accepted, for the reminder spacing gate', async () => {
    queueSelects(
      [
        { userId: OWNER, token: 'live' },
        { userId: OWNER, token: 'failed' },
      ],
      [{ userId: OWNER, preferredLocale: 'en' }]
    );
    const sets: unknown[] = [];
    mockUpdate.mockImplementation(() => ({
      set: vi.fn((values: unknown) => {
        sets.push(values);
        return { where: vi.fn().mockResolvedValue(undefined) };
      }),
    }));
    const { sender } = fakeSender((messages) =>
      messages.map((message) => ({
        token: message.token,
        ok: message.token === 'live',
        shouldPrune: false,
      }))
    );

    await sendNotificationPush(
      [OWNER],
      { type: 'share.reply', actor: { id: FRIEND } },
      sender
    );

    expect(mockUpdate).toHaveBeenCalledTimes(1);
    expect(sets).toEqual([{ lastPushedAt: expect.any(Date) }]);
  });

  it('swallows a sender failure — push must never fail the request', async () => {
    queueSelects(
      [{ userId: OWNER, token: 'owner-phone' }],
      [{ userId: OWNER, preferredLocale: 'en' }]
    );
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
    const sender: PushSender = {
      send: vi.fn().mockRejectedValue(new Error('APNs is down')),
    };

    await expect(
      sendNotificationPush(
        [OWNER],
        { type: 'share.reaction', actor: { id: FRIEND } },
        sender
      )
    ).resolves.toBeUndefined();
    expect(errors).toHaveBeenCalled();
    errors.mockRestore();
  });

  // The sender is resolved inside the try, not as a default argument: default
  // arguments evaluate BEFORE the body, so parsing a malformed .p8 would reject
  // the after() task instead of being swallowed here.
  it('survives a malformed APNs signing key with no sender passed', async () => {
    queueSelects(
      [{ userId: OWNER, token: 'owner-phone' }],
      [{ userId: OWNER, preferredLocale: 'en' }]
    );
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.stubEnv('APNS_KEY_ID', 'ABC123DEFG');
    vi.stubEnv('APNS_TEAM_ID', 'ZNG57U88R5');
    vi.stubEnv('APNS_BUNDLE_ID', 'com.khoivo.nham');
    vi.stubEnv('APNS_KEY_P8', '-----BEGIN PRIVATE KEY-----\nnot-a-key\n');

    await expect(
      sendNotificationPush([OWNER], {
        type: 'share.reaction',
        actor: { id: FRIEND },
      })
    ).resolves.toBeUndefined();

    vi.unstubAllEnvs();
    errors.mockRestore();
  });

  it('loads only iOS registrations — the DB CHECK still admits other platforms', async () => {
    queueSelects(
      [{ userId: OWNER, token: 'owner-phone' }],
      [{ userId: OWNER, preferredLocale: 'en' }]
    );

    await sendNotificationPush(
      [OWNER],
      { type: 'share.reaction', actor: { id: FRIEND } },
      { send: async () => [] }
    );

    const atoms = clauseAtoms(selectWheres[0]);
    expect(atoms).toContain('col:platform');
    expect(atoms).toContain('val:ios');
  });

  it('skips the fan-out when the global push budget is exhausted', async () => {
    const { Errors } = await import('@/lib/core/errors/catalog');
    // A block, not an outage: `pushGlobalHourly` is degraded, so only a real
    // over-budget verdict throws `RateLimitedError`.
    mockAssertRateLimit
      .mockResolvedValueOnce(undefined)
      .mockRejectedValueOnce(Errors.rateLimited(undefined, 60));
    queueSelects(
      [{ userId: OWNER, token: 'owner-phone' }],
      [{ userId: OWNER, preferredLocale: 'en' }]
    );
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { sender } = fakeSender(allOk);

    await expect(
      sendNotificationPush(
        [OWNER],
        { type: 'share.reaction', actor: { id: FRIEND } },
        sender
      )
    ).resolves.toBeUndefined();

    // The budget is charged with the messages already built, immediately before
    // the send — so it counts real pushes. The row is already committed, so a
    // block drops the push and returns; it never touches the sender and never
    // throws.
    expect(mockAssertRateLimit.mock.calls).toEqual([
      ['pushActorHourly', { kind: 'user', value: FRIEND }],
      ['pushGlobalHourly', { kind: 'global', value: 'push' }],
    ]);
    expect(sender.send).not.toHaveBeenCalled();
    warn.mockRestore();
  });

  it('skips an exhausted actor before the shared budget while another actor sends', async () => {
    const { Errors } = await import('@/lib/core/errors/catalog');
    mockAssertRateLimit.mockImplementation(async (policy, key) => {
      if (policy === 'pushActorHourly' && key.value === FRIEND) {
        throw Errors.rateLimited(undefined, 60);
      }
    });
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { sender, sent } = fakeSender(allOk);
    for (const actor of [FRIEND, GROUP]) {
      queueSelects([{ userId: OWNER, token: 'owner-phone' }], []);
      await expect(
        sendNotificationPush(
          [OWNER],
          { type: 'share.reaction', actor: { id: actor } },
          sender
        )
      ).resolves.toBeUndefined();
    }
    expect(mockAssertRateLimit.mock.calls).toEqual([
      ['pushActorHourly', { kind: 'user', value: FRIEND }],
      ['pushActorHourly', { kind: 'user', value: GROUP }],
      ['pushGlobalHourly', { kind: 'global', value: 'push' }],
    ]);
    expect(sent).toHaveLength(1);
    warn.mockRestore();
  });

  it('swallows a database failure the same way', async () => {
    mockSelect.mockImplementation(() => {
      throw new Error('connection lost');
    });
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {});

    await expect(
      sendNotificationPush([OWNER], {
        type: 'share.reaction',
        actor: { id: FRIEND },
      })
    ).resolves.toBeUndefined();
    expect(errors).toHaveBeenCalled();
    errors.mockRestore();
  });
});

describe('sendChatMessagePush', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockDelete.mockImplementation(() => ({
      where: vi.fn().mockResolvedValue(undefined),
    }));
  });

  it('fans out to the audience the producer captured, titled by the sender', async () => {
    queueSelects(
      [
        { userId: OWNER, token: 'owner-phone' },
        { userId: FRIEND, token: 'friend-phone' },
      ],
      [
        { userId: OWNER, preferredLocale: 'vi' },
        { userId: FRIEND, preferredLocale: 'en' },
      ],
      [{ displayName: 'Mai', handle: 'mai' }]
    );
    const { sender, sent } = fakeSender(allOk);

    await sendChatMessagePush(
      {
        groupId: GROUP,
        senderId: 'd3bbde22-cf3e-4bb1-9e9f-9eecef613d44',
        preview: 'Ăn cơm chưa',
        recipientIds: [OWNER, FRIEND],
      },
      sender
    );

    expect(sent[0]).toHaveLength(2);
    // A chat push reads like a chat: the sender is the title in EVERY locale.
    expect(sent[0].every((message) => message.title === 'Mai')).toBe(true);
    expect(sent[0].every((message) => message.body === 'Ăn cơm chưa')).toBe(
      true
    );
    expect(sent[0][0].collapseKey).toBe(`chat:${GROUP}`);
    // One conversation on the device too: the group, not the sender.
    expect(sent[0][0].conversationId).toBe(`chat:${GROUP}`);
    expect(sent[0][0].data).toEqual({
      type: 'chat.message',
      targetType: 'chat_group',
      targetId: GROUP,
    });
  });

  it.each([
    ['a'.repeat(500), 'a'.repeat(140)],
    [`${'a'.repeat(138)}bo\u0300`, `${'a'.repeat(138)}b`],
    [`${'a'.repeat(139)}🍜`, 'a'.repeat(139)],
    [`${'a'.repeat(138)}👍🏽`, 'a'.repeat(138)],
    [`${'a'.repeat(138)}🍜!`, `${'a'.repeat(138)}🍜`],
  ])('keeps whole characters in the lock-screen preview %#', async (preview, expected) => {
    queueSelects(
      [{ userId: OWNER, token: 'owner-phone' }],
      [{ userId: OWNER, preferredLocale: 'en' }],
      [{ displayName: 'Mai', handle: 'mai' }]
    );
    const { sender, sent } = fakeSender(allOk);

    await sendChatMessagePush(
      {
        groupId: GROUP,
        senderId: FRIEND,
        preview,
        recipientIds: [OWNER],
      },
      sender
    );

    expect(sent[0][0].body).toBe(expected);
  });

  // The audience is fixed at write time, so an empty list means the sender was
  // alone in the room WHEN THEY SENT — this module must not go look again and
  // find whoever has joined since.
  it('sends nothing, and reads nothing, for an empty audience', async () => {
    const { sender } = fakeSender(allOk);

    await sendChatMessagePush(
      { groupId: GROUP, senderId: OWNER, preview: 'hi', recipientIds: [] },
      sender
    );

    expect(mockSelect).not.toHaveBeenCalled();
    expect(sender.send).not.toHaveBeenCalled();
  });
});
