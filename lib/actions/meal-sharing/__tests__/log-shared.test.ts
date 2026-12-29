import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// Push (Phase 4) rides on next/server's `after()`, which needs a request scope
// these unit suites don't have. The double runs the callback inline so the
// scheduling itself is assertable; what the push then does is covered by
// lib/domain/notifications/__tests__/push.test.ts.
const { mockAfter, mockSendNotificationPush, mockSendChatMessagePush } =
  vi.hoisted(() => ({
    mockAfter: vi.fn((task: () => unknown) => {
      void task();
    }),
    mockSendNotificationPush: vi.fn(async (): Promise<void> => undefined),
    mockSendChatMessagePush: vi.fn(async (): Promise<void> => undefined),
  }));
vi.mock('next/server', async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  after: mockAfter,
}));
vi.mock('@/lib/domain/notifications/push', () => ({
  sendNotificationPush: mockSendNotificationPush,
  sendChatMessagePush: mockSendChatMessagePush,
}));

// Notifications: this suite asserts WHO gets told; the helper's own upsert and
// retract semantics live in lib/domain/notifications/__tests__.
const { mockNotify, mockRetractActor } = vi.hoisted(() => ({
  mockNotify: vi.fn(async (..._args: unknown[]): Promise<string[]> => []),
  mockRetractActor: vi.fn(
    async (..._args: unknown[]): Promise<void> => undefined
  ),
}));
vi.mock('@/lib/domain/notifications/notify', () => ({
  notify: mockNotify,
  retractActor: mockRetractActor,
}));

const { mockUser, mockCanViewShare, mockTxSelect, mockTxInsert, mockTx } =
  vi.hoisted(() => {
    const mockTxSelect = vi.fn(() => ({
      from: vi.fn().mockReturnValue({
        where: vi.fn().mockReturnValue(
          // Thenable + .for('update') — the share helper locks the row. The owner
          // has opted in to auto-share (the column default is off).
          Object.assign(Promise.resolve([{ autoShareToCircle: true }]), {
            for: vi.fn().mockResolvedValue([{ autoShareToCircle: true }]),
          })
        ),
      }),
    }));
    const mockTxInsert = vi.fn();
    return {
      mockUser: { id: 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11' },
      mockCanViewShare: vi.fn(),
      mockTxSelect,
      mockTxInsert,
      mockTx: { select: mockTxSelect, insert: mockTxInsert },
    };
  });

// copy_split gate. Stubbed so the locked case is reachable without an
// entitlements fixture; the default no-op resolve mirrors an unenforced build.
const assertFeatureAccess = vi.hoisted(() => vi.fn());
const micronutrientGate = vi.hoisted(() =>
  vi.fn().mockResolvedValue({ locked: false })
);
vi.mock('@/lib/domain/billing/feature-gate', () => ({
  assertFeatureAccess,
  checkFeatureGate: micronutrientGate,
}));

const _PROFILE_CREATED_AT = new Date('2026-01-01T00:00:00.000Z');

vi.mock('@/lib/infra/auth/session', () => ({
  requireAuthAndProfile: vi.fn().mockResolvedValue({
    user: mockUser,
    profile: { createdAt: new Date('2026-01-01T00:00:00.000Z') },
  }),
}));
vi.mock('@/lib/infra/db/client', () => ({
  db: {
    transaction: vi.fn((run: (tx: typeof mockTx) => Promise<unknown>) =>
      run(mockTx)
    ),
  },
}));
vi.mock('@/lib/domain/social/shares/share-visibility', () => ({
  canViewShare: mockCanViewShare,
}));

import { logSharedMealAction } from '@/lib/actions/meal-sharing/log-shared';
import { FeatureLockedError } from '@/lib/core/errors/app-error';
import { mealItems, meals, mealShares } from '@/lib/infra/db/schema';

const SHARE_ID = 'b1ffcd00-ad1c-4ff9-8c7e-7ccace491b22';
const SOURCE_MEAL_ID = 'c2aade11-be2d-4aa0-8d8f-8ddbdf502c33';
const SOURCE_ITEM_ID = 'd3bbde22-cf3e-4bb1-9e9f-9eecef613d44';
const NEW_MEAL_ID = 'e4ccef33-df4f-4cc2-af0f-0ffdf0724e55';

function sourceMeal(overrides: Record<string, unknown> = {}) {
  return {
    id: SOURCE_MEAL_ID,
    userId: 'f5dd0044-e150-4dd3-b012-b00e01835f66',
    rawInput: 'Bún chả',
    mealSlot: 'lunch',
    confidenceOverall: 'high',
    loggedAt: new Date('2026-07-10T05:00:00.000Z'),
    entryMode: 'precise',
    alcoholG: 10,
    portionFactor: 0.5,
    caloriesKcal: 600,
    proteinG: 30,
    carbohydrateG: 70,
    fatG: 20,
    ...overrides,
  };
}

function sourceItem() {
  return {
    id: SOURCE_ITEM_ID,
    mealId: SOURCE_MEAL_ID,
    ingredientName: 'Bún chả',
    mealItemName: 'Bún chả',
    mealItemOrder: 0,
    foodCompositionId: null,
    estimatedGrams: 400,
    userFacingUnit: '1 phần',
    cookingMethod: null,
    matchConfidence: 0.9,
    caloriesKcal: 600,
    proteinG: 30,
    carbohydrateG: 70,
    fatG: 20,
  };
}

function queueSource(rows: unknown[]) {
  const locked = Object.assign(Promise.resolve(rows), {
    for: vi.fn().mockResolvedValue(rows),
  });
  const query = {
    innerJoin: vi.fn(),
    where: vi.fn(),
    limit: vi.fn().mockReturnValue(locked),
  };
  query.innerJoin.mockReturnValue(query);
  query.where.mockReturnValue(query);
  mockTxSelect.mockReturnValueOnce({
    from: vi.fn().mockReturnValue(query),
  });
}

function queueItems(rows: unknown[]) {
  mockTxSelect.mockReturnValueOnce({
    from: vi.fn().mockReturnValue({
      where: vi.fn().mockResolvedValue(rows),
    }),
  });
}

function captureCopies() {
  const captured: {
    meal?: Record<string, unknown>;
    items?: Record<string, unknown>[];
  } = {};
  mockTxInsert.mockImplementation((table: unknown) => {
    if (table === meals) {
      return {
        values: vi.fn((values: Record<string, unknown>) => {
          captured.meal = values;
          return {
            returning: vi.fn().mockResolvedValue([{ id: NEW_MEAL_ID }]),
          };
        }),
      };
    }
    if (table === mealShares) {
      return {
        values: vi.fn(() => ({
          onConflictDoNothing: vi.fn(() => ({
            returning: vi
              .fn()
              .mockResolvedValue([{ id: SHARE_ID, visibility: 'circle' }]),
          })),
        })),
      };
    }
    if (table === mealItems) {
      return {
        values: vi.fn((values: Record<string, unknown>[]) => {
          captured.items = values;
          return Promise.resolve(undefined);
        }),
      };
    }
    throw new Error('Unexpected insert table.');
  });
  return captured;
}

function log(factor: 1 | 0.5) {
  return logSharedMealAction({
    shareId: SHARE_ID,
    factor,
    loggedDate: '2026-07-17',
    timezoneOffset: -420,
    newMealId: NEW_MEAL_ID,
  });
}

describe('logSharedMealAction', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockCanViewShare.mockResolvedValue(true);
  });

  it.each([false, true])(
    'stores copy nutrients and scopes the response (locked=%s)',
    async (locked) => {
      micronutrientGate.mockResolvedValueOnce({ locked });
      queueSource([sourceMeal({ sodiumMg: 120 })]);
      queueItems([{ ...sourceItem(), sodiumMg: 120 }]);
      const captured = captureCopies();

      const result = await log(1);

      expect(captured.meal).toMatchObject({
        userId: mockUser.id,
        caloriesKcal: 600,
        alcoholG: 10,
        portionFactor: 0.5,
      });
      expect(captured.items?.[0]).toMatchObject({
        mealId: NEW_MEAL_ID,
        estimatedGrams: 400,
        caloriesKcal: 600,
      });
      expect(result.meal.portionFactor).toBe(0.5);
      expect(captured.meal?.sodiumMg).toBe(120);
      expect(captured.items?.[0].sodiumMg).toBe(120);
      expect(result.meal.nutrition.sodiumMg).toBe(locked ? null : 120);
      expect(result.meal.mealItemGroups[0].nutrition.sodiumMg).toBe(
        locked ? null : 120
      );
      expect(
        result.meal.mealItemGroups[0].ingredients[0].nutrition.sodiumMg
      ).toBe(locked ? null : 120);
      expect(micronutrientGate).toHaveBeenCalledTimes(1);
    }
  );

  it('stamps the copy with the source meal, not the moment I tapped', async () => {
    // `log()` sends loggedDate 2026-07-17, a week after the source was eaten,
    // and it must not move the copy: the same eating event belongs at the same
    // instant, under the same slot. Before the fix the day came from that
    // parameter and the clock from `new Date()`, with the slot re-inferred.
    queueSource([sourceMeal({ isBackfilled: true })]);
    queueItems([sourceItem()]);
    const captured = captureCopies();

    const result = await log(1);

    expect(captured.meal).toMatchObject({
      loggedAt: new Date('2026-07-10T05:00:00.000Z'),
      mealSlot: 'lunch',
      // Logged for a past day by its owner; the copy keeps that.
      isBackfilled: true,
    });
    expect(result.meal.loggedAt).toBe('2026-07-10T05:00:00.000Z');
    expect(result.meal.mealSlot).toBe('lunch');
  });

  describe('a copy of a meal my friend logged live', () => {
    // Their 12:00 (UTC+7) lunch on Jul 10, logged at the time: not backfilled.
    afterEach(() => vi.useRealTimers());

    it('stays unflagged when I log it the same day', async () => {
      vi.useFakeTimers({ toFake: ['Date'] });
      vi.setSystemTime(new Date('2026-07-10T09:00:00.000Z')); // 16:00 Jul 10
      queueSource([sourceMeal({ isBackfilled: false })]);
      queueItems([sourceItem()]);
      const captured = captureCopies();

      await log(1);

      expect(captured.meal).toMatchObject({ isBackfilled: false });
    });

    it('is flagged when I log it the next morning, a day past for me', async () => {
      vi.useFakeTimers({ toFake: ['Date'] });
      vi.setSystemTime(new Date('2026-07-11T01:00:00.000Z')); // 08:00 Jul 11
      queueSource([sourceMeal({ isBackfilled: false })]);
      queueItems([sourceItem()]);
      const captured = captureCopies();

      await log(1);

      // My share goes out now under Jul 10, 20h after a 13h-old meal: the
      // gap guess would miss it, the flag does not.
      expect(captured.meal).toMatchObject({ isBackfilled: true });
    });
  });

  it('schedules the owner push once the copy commits', async () => {
    const OWNER = 'd3bbde22-cf3e-4bb1-9e9f-9eecef613d44';
    queueSource([{ ...sourceMeal(), shareActorId: OWNER }]);
    queueItems([sourceItem()]);
    captureCopies();
    mockNotify.mockResolvedValueOnce([OWNER]);

    await log(1);

    expect(mockAfter).toHaveBeenCalledTimes(1);
    expect(mockSendNotificationPush).toHaveBeenCalledWith([OWNER], {
      type: 'share.logged',
      actor: { id: mockUser.id },
      objectType: 'share',
      objectId: SHARE_ID,
      groupKey: `share.logged:${SHARE_ID}`,
    });
  });

  it('halves nutrition and multiplies the source portion factor', async () => {
    queueSource([sourceMeal()]);
    queueItems([sourceItem()]);
    const captured = captureCopies();

    const result = await log(0.5);

    expect(captured.meal).toMatchObject({
      caloriesKcal: 300,
      proteinG: 15,
      alcoholG: 5,
      portionFactor: 0.25,
    });
    expect(captured.items?.[0]).toMatchObject({
      estimatedGrams: 200,
      caloriesKcal: 300,
      proteinG: 15,
    });
    expect(result.meal.portionFactor).toBe(0.25);
    expect(result.meal.nutrition.caloriesKcal).toBe(300);
  });

  it('refuses a stranger before reading the source meal', async () => {
    mockCanViewShare.mockResolvedValue(false);

    await expect(log(1)).rejects.toThrow('Không tìm thấy bài chia sẻ.');
    expect(mockTxSelect).not.toHaveBeenCalled();
    expect(mockTxInsert).not.toHaveBeenCalled();
  });

  it('refuses a cheat source', async () => {
    queueSource([sourceMeal({ entryMode: 'cheat' })]);

    await expect(log(1)).rejects.toThrow('Không thể ăn theo bữa xả.');
    expect(mockTxInsert).not.toHaveBeenCalled();
  });

  it('refuses an item-less precise source', async () => {
    queueSource([sourceMeal()]);
    queueItems([]);

    await expect(log(1)).rejects.toThrow('không có món để thêm');
    expect(mockTxInsert).not.toHaveBeenCalled();
  });
});

describe('logSharedMealAction — premium (copy_split)', () => {
  // Copying a friend's meal off the wall is the same Premium-card feature as
  // the directed share, so it is gated on the same key — and, like the share,
  // ahead of the transaction rather than inside it.
  beforeEach(() => vi.clearAllMocks());

  it('refuses a locked user before reading the share', async () => {
    assertFeatureAccess.mockRejectedValueOnce(
      new FeatureLockedError('copy_split', 'not_entitled', 'locked')
    );

    await expect(
      logSharedMealAction({
        shareId: SHARE_ID,
        factor: 1,
        loggedDate: '2026-06-24',
        timezoneOffset: -420,
      })
    ).rejects.toBeInstanceOf(FeatureLockedError);

    expect(assertFeatureAccess).toHaveBeenCalledWith(
      { userId: mockUser.id },
      'copy_split'
    );
    expect(mockCanViewShare).not.toHaveBeenCalled();
    expect(mockTxSelect).not.toHaveBeenCalled();
    expect(mockTxInsert).not.toHaveBeenCalled();
  });
});
