import { beforeEach, describe, expect, it, vi } from 'vitest';

// KALLO-03: every change to the Circle auto-share preference leaves a consent
// record (user_profiles.auto_share_updated_at) — on opt-in AND opt-out.

const { mockGetUser, mockSet, mockReturning, mockSelectRows } = vi.hoisted(
  () => ({
    mockGetUser: vi.fn(),
    mockSet: vi.fn(),
    mockReturning: vi.fn(),
    mockSelectRows: vi.fn(),
  })
);

vi.mock('@/lib/infra/auth/session', () => ({
  getRequestUser: mockGetUser,
}));

vi.mock('@/lib/infra/db/client', () => ({
  db: {
    update: () => ({
      set: (values: unknown) => {
        mockSet(values);
        return { where: () => ({ returning: mockReturning }) };
      },
    }),
    select: () => ({
      from: () => ({ where: () => ({ limit: mockSelectRows }) }),
    }),
  },
}));

import {
  readAutoShareToCircle,
  setAutoShareToCircle,
} from '@/lib/actions/visibility/sharing-preferences';

const USER_ID = '9d1f2c44-7b3e-4a55-9c22-1aa2bb334455';

describe('setAutoShareToCircle', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGetUser.mockResolvedValue({ id: USER_ID });
    mockReturning.mockResolvedValue([{ userId: USER_ID }]);
  });

  it.each([true, false])(
    'stamps auto_share_updated_at when set to %s',
    async (enabled) => {
      const before = Date.now();

      await setAutoShareToCircle(enabled, USER_ID);

      expect(mockSet).toHaveBeenCalledTimes(1);
      const values = mockSet.mock.calls[0][0] as {
        autoShareToCircle: boolean;
        autoShareUpdatedAt: Date;
      };
      expect(values.autoShareToCircle).toBe(enabled);
      expect(values.autoShareUpdatedAt).toBeInstanceOf(Date);
      expect(values.autoShareUpdatedAt.getTime()).toBeGreaterThanOrEqual(
        before
      );
    }
  );

  it('rejects a non-boolean from a direct caller before touching the DB', async () => {
    await expect(setAutoShareToCircle('yes' as never)).rejects.toThrow();
    expect(mockSet).not.toHaveBeenCalled();
  });

  it('rejects a change from a settings page opened by another account', async () => {
    const previous = 'ff69bbae-0d76-48c0-90f5-b4867d2cb87b';
    await expect(setAutoShareToCircle(true, previous)).rejects.toThrow();
    expect(mockSet).not.toHaveBeenCalled();
  });

  it('refuses an unauthenticated caller', async () => {
    mockGetUser.mockResolvedValue(null);

    await expect(setAutoShareToCircle(true)).rejects.toThrow();
    expect(mockSet).not.toHaveBeenCalled();
  });
});

describe('readAutoShareToCircle', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGetUser.mockResolvedValue({ id: USER_ID });
  });

  it('reads the stored value for the signed-in account without writing', async () => {
    mockSelectRows.mockResolvedValue([{ autoShareToCircle: true }]);

    await expect(readAutoShareToCircle()).resolves.toEqual({
      userId: USER_ID,
      autoShareToCircle: true,
    });
    expect(mockSet).not.toHaveBeenCalled();
  });

  it('refuses an unauthenticated caller before reading', async () => {
    mockGetUser.mockResolvedValue(null);

    await expect(readAutoShareToCircle()).rejects.toThrow();
    expect(mockSelectRows).not.toHaveBeenCalled();
  });

  it('fails rather than guessing when the profile row is missing', async () => {
    mockSelectRows.mockResolvedValue([]);

    await expect(readAutoShareToCircle()).rejects.toThrow();
  });
});
