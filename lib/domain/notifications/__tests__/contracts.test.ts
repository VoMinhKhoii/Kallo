import { describe, expect, it } from 'vitest';
import {
  deletePushTokenBodySchema,
  markReadBodySchema,
  markSeenBodySchema,
  notificationsListQuerySchema,
  pushTokenBodySchema,
} from '@/lib/domain/notifications/contracts';

const ID = 'd3bbef22-cf3e-4bb1-9e90-9eecef613d44';

describe('notificationsListQuerySchema', () => {
  it('defaults the page size and leaves the cursor optional', () => {
    expect(notificationsListQuerySchema.parse({})).toEqual({ limit: 25 });
  });

  it('coerces the query-string limit', () => {
    expect(notificationsListQuerySchema.parse({ limit: '10' }).limit).toBe(10);
  });

  it('caps the page size at 50', () => {
    expect(() => notificationsListQuerySchema.parse({ limit: 51 })).toThrow();
    expect(() => notificationsListQuerySchema.parse({ limit: 0 })).toThrow();
    expect(() => notificationsListQuerySchema.parse({ limit: 2.5 })).toThrow();
  });

  it('keeps an opaque cursor verbatim', () => {
    const before = 'eyJ0cyI6IjIwMjYifQ';
    expect(notificationsListQuerySchema.parse({ before }).before).toBe(before);
  });
});

describe('markSeenBodySchema', () => {
  it('requires an ISO instant', () => {
    expect(
      markSeenBodySchema.parse({ before: '2026-08-01T10:00:00.000Z' }).before
    ).toBe('2026-08-01T10:00:00.000Z');
    expect(() => markSeenBodySchema.parse({ before: '2026-08-01' })).toThrow();
    expect(() => markSeenBodySchema.parse({})).toThrow();
  });
});

describe('markReadBodySchema', () => {
  it('accepts a bounded list of uuids and lowercases them', () => {
    expect(markReadBodySchema.parse({ ids: [ID.toUpperCase()] })).toEqual({
      ids: [ID],
    });
  });

  it('rejects an empty list, a too-long list and non-uuids', () => {
    expect(() => markReadBodySchema.parse({ ids: [] })).toThrow();
    expect(() =>
      markReadBodySchema.parse({ ids: new Array(51).fill(ID) })
    ).toThrow();
    expect(() => markReadBodySchema.parse({ ids: ['nope'] })).toThrow();
  });
});

const HEX = 'ab'.repeat(32);
const FCM = 'cT9x_Zk-Q2a:APA91bH-example_token';

describe('pushTokenBodySchema', () => {
  it('accepts a hex APNs device token for iOS', () => {
    expect(pushTokenBodySchema.parse({ token: HEX, platform: 'ios' })).toEqual({
      token: HEX,
      platform: 'ios',
    });
  });

  it('rejects anything APNs could not address', () => {
    expect(
      pushTokenBodySchema.safeParse({
        token: 'apns-device-token',
        platform: 'ios',
      }).success
    ).toBe(false);
    // Odd length: not whole bytes.
    expect(
      pushTokenBodySchema.safeParse({ token: 'abc', platform: 'ios' }).success
    ).toBe(false);
  });

  it('accepts an FCM registration token for Android, with its time zone', () => {
    const body = {
      token: FCM,
      platform: 'android',
      timeZone: 'Asia/Ho_Chi_Minh',
    };
    expect(pushTokenBodySchema.parse(body)).toEqual(body);
    expect(
      pushTokenBodySchema.parse({ ...body, timeZone: 'Mars/Olympus' })
    ).toEqual({ token: FCM, platform: 'android' });
  });

  it.each([
    ['an FCM token sent as iOS', { token: FCM, platform: 'ios' }],
    ['an empty Android token', { token: '', platform: 'android' }],
    ['a space', { token: 'abc def', platform: 'android' }],
    ['a slash', { token: 'abc/def', platform: 'android' }],
    ['a trailing newline', { token: `${FCM}\n`, platform: 'android' }],
    ['4097 characters', { token: 'a'.repeat(4097), platform: 'android' }],
    ['web', { token: FCM, platform: 'web' }],
    ['no platform', { token: HEX }],
  ])('rejects %s', (_, body) => {
    expect(pushTokenBodySchema.safeParse(body).success).toBe(false);
  });
});

describe('deletePushTokenBodySchema', () => {
  it.each([HEX, FCM])('accepts either platform’s token: %s', (token) => {
    expect(deletePushTokenBodySchema.parse({ token })).toEqual({ token });
  });

  it('rejects a string neither transport could have issued', () => {
    expect(
      deletePushTokenBodySchema.safeParse({ token: 'not a token' }).success
    ).toBe(false);
  });
});
