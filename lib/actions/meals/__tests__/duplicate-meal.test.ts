import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/domain/meals/logged-at', async () => ({
  stampLoggedAt: (await import('@/lib/domain/meals/__tests__/logged-at-double'))
    .clockStamp,
}));

// ---------------------------------------------------------------------------
// Mocks — the copy runs entirely inside one transaction.
// ---------------------------------------------------------------------------

const { mockTxInsert, mockTxSelect, mockTx } = vi.hoisted(() => {
  const optedIn = [{ autoShareToCircle: true, autoShareUpdatedAt: new Date() }];
  const mockTxInsert = vi.fn();
  const mockTxSelect = vi.fn(() => ({
    from: vi.fn().mockReturnValue({
      where: vi.fn().mockReturnValue(
        // Thenable + .for('update') — the share helper locks the row. The owner
        // has opted in to auto-share (the column default is off).
        Object.assign(Promise.resolve(optedIn), {
          for: vi.fn().mockResolvedValue(optedIn),
        })
      ),
    }),
  }));
  return {
    mockTxInsert,
    mockTxSelect,
    mockTx: {
      delete: vi.fn(),
      insert: mockTxInsert,
      update: vi.fn(),
      select: mockTxSelect,
    },
  };
});

// Relog gate. Mocked (rather than left to the kill-switch default) so the
// locked case is reachable without an entitlements fixture; the default is a
// no-op resolve, which is exactly what an unenforced build does.
const assertFeatureAccess = vi.hoisted(() => vi.fn());
const micronutrientGate = vi.hoisted(() =>
  vi.fn().mockResolvedValue({ locked: false })
);
vi.mock('@/lib/domain/billing/feature-gate', () => ({
  assertFeatureAccess,
  checkFeatureGate: micronutrientGate,
}));

vi.mock('@/lib/infra/auth/session', async () => {
  const { MOCK_USER, MOCK_PROFILE } = await import('./meal-doubles');
  return {
    requireAuthAndProfile: vi
      .fn()
      .mockResolvedValue({ user: MOCK_USER, profile: MOCK_PROFILE }),
  };
});

vi.mock('@/lib/infra/db/client', () => ({
  db: {
    transaction: vi.fn((fn: (tx: typeof mockTx) => Promise<unknown>) =>
      fn(mockTx)
    ),
    select: vi.fn(),
    delete: vi.fn(),
    selectDistinctOn: vi.fn(),
  },
}));

vi.mock(
  '@/lib/infra/db/schema',
  async () => (await import('./meal-doubles')).schema
);

// ---------------------------------------------------------------------------
// Module under test — imported AFTER mocks
// ---------------------------------------------------------------------------

import { duplicateMealAction } from '@/lib/actions/meals/duplicate-meal';
import { FeatureLockedError } from '@/lib/core/errors/app-error';
import {
  LOGGED_AT,
  MOCK_USER as mockUser,
  mockInsertRouting,
  UUID_1,
  UUID_2,
  UUID_MEAL,
} from './meal-doubles';

describe('duplicateMealAction', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  function queueMealLookup(rows: unknown[]) {
    const limitResult = Object.assign(Promise.resolve(rows), {
      for: vi.fn().mockResolvedValue(rows),
    });
    mockTxSelect.mockReturnValueOnce({
      from: vi.fn().mockReturnValue({
        where: vi.fn().mockReturnValue({
          limit: vi.fn().mockReturnValue(limitResult),
        }),
      }),
    });
  }
  function queueItemLookup(rows: unknown[]) {
    mockTxSelect.mockReturnValueOnce({
      from: vi.fn().mockReturnValue({
        where: vi.fn().mockResolvedValue(rows),
      }),
    });
  }
  function sourceMeal(overrides: Record<string, unknown> = {}) {
    return {
      id: UUID_MEAL,
      userId: mockUser.id,
      rawInput: 'Phở bò',
      mealSlot: 'lunch',
      confidenceOverall: 'high',
      loggedAt: LOGGED_AT,
      entryMode: 'precise',
      alcoholG: 12,
      portionFactor: 1,
      caloriesKcal: 520,
      proteinG: 31,
      carbohydrateG: 60,
      fatG: 14,
      ...overrides,
    };
  }
  function sourceItem(overrides: Record<string, unknown> = {}) {
    return {
      id: UUID_1,
      mealId: UUID_MEAL,
      ingredientName: 'Bánh phở',
      mealItemName: 'Phở bò',
      mealItemOrder: 0,
      foodCompositionId: 'fc-1',
      estimatedGrams: 200,
      userFacingUnit: '1 tô',
      cookingMethod: 'luộc',
      matchConfidence: 0.9,
      caloriesKcal: 300,
      proteinG: 5,
      carbohydrateG: 60,
      fatG: 2,
      ...overrides,
    };
  }

  // `.values()` captures the inserted meal/item rows; the meals insert chains
  // `.returning` and the item insert is awaited directly (awaiting the plain
  // object is a no-op). The default share-to-circle insert on mealShares is
  // routed to its own chain so it never lands in `captured`.
  function captureInserts(captured: unknown[]) {
    mockTxInsert.mockImplementation(mockInsertRouting(captured, UUID_2));
  }

  it('rejects a meal that belongs to another user (userId-scoped lookup)', async () => {
    queueMealLookup([]); // scoped lookup finds nothing for this user

    await expect(
      duplicateMealAction({
        mealId: UUID_MEAL,
        loggedDate: '2026-06-24',
        timezoneOffset: -420,
      })
    ).rejects.toThrow('không thuộc về bạn');

    expect(mockTxInsert).not.toHaveBeenCalled();
  });

  it('refuses to duplicate a cheat meal', async () => {
    queueMealLookup([sourceMeal({ entryMode: 'cheat' })]);

    await expect(
      duplicateMealAction({
        mealId: UUID_MEAL,
        loggedDate: '2026-06-24',
        timezoneOffset: -420,
      })
    ).rejects.toThrow('bữa xả');
    expect(mockTxInsert).not.toHaveBeenCalled();
  });

  it.each([false, true])(
    'copies all nutrients but scopes the response (locked=%s)',
    async (locked) => {
      micronutrientGate.mockResolvedValueOnce({ locked });
      queueMealLookup([sourceMeal({ sodiumMg: 120, isBackfilled: false })]);
      queueItemLookup([
        sourceItem({ sodiumMg: 120 }),
        sourceItem({
          id: UUID_2,
          ingredientName: 'Thịt bò',
          estimatedGrams: 100,
          caloriesKcal: 220,
          proteinG: 26,
          carbohydrateG: 0,
          fatG: 12,
        }),
      ]);

      const inserts: unknown[] = [];
      captureInserts(inserts);

      const result = await duplicateMealAction({
        mealId: UUID_MEAL,
        newMealId: UUID_2,
        loggedDate: '2026-06-24',
        timezoneOffset: -420,
      });

      // First insert = the new meal row; carries the source's numbers + alcohol.
      const mealInsert = inserts[0] as Record<string, unknown>;
      expect(mealInsert.id).toBe(UUID_2);
      expect(mealInsert.rawInput).toBe('Phở bò');
      expect(mealInsert.alcoholG).toBe(12);
      expect(mealInsert.entryMode).toBe('precise');
      // A re-log is a new eating event: logged now for a past day, it is
      // backfilled by its own stamp whatever the source was.
      expect(mealInsert.isBackfilled).toBe(true);

      // Second insert = the copied item rows, re-parented with fresh ids.
      const itemInserts = inserts[1] as Record<string, unknown>[];
      expect(itemInserts).toHaveLength(2);
      for (const row of itemInserts) {
        expect(row.mealId).toBe(UUID_2);
        expect(row.id).not.toBe(UUID_1);
        expect(row.id).not.toBe(UUID_2);
      }
      expect(itemInserts[0]?.foodCompositionId).toBe('fc-1');
      expect(itemInserts[0]?.estimatedGrams).toBe(200);
      expect(itemInserts[0]?.caloriesKcal).toBe(300);

      // The returned meal reconstructs both ingredients under the new id.
      expect(result.meal.id).toBe(UUID_2);
      expect(result.meal.nutrition.caloriesKcal).toBe(520);
      expect(mealInsert.sodiumMg).toBe(120);
      expect(itemInserts[0].sodiumMg).toBe(120);
      expect(result.meal.nutrition.sodiumMg).toBe(locked ? null : 120);
      expect(result.meal.mealItemGroups[0].nutrition.sodiumMg).toBe(
        locked ? null : 120
      );
      expect(
        result.meal.mealItemGroups[0].ingredients[0].nutrition.sodiumMg
      ).toBe(locked ? null : 120);
      expect(micronutrientGate).toHaveBeenCalledTimes(1);
      expect(result.meal.mealItemGroups[0]?.ingredients).toHaveLength(2);
      // A re-log is a brand-new meal, auto-shared because this owner opted in.
      expect(result.meal.share).toEqual({
        shareId: 'share-1',
        visibility: 'circle',
      });
    }
  );

  it('refuses a locked user before opening the transaction', async () => {
    assertFeatureAccess.mockRejectedValueOnce(
      new FeatureLockedError('relog', 'not_entitled', 'locked')
    );
    const inserts: unknown[] = [];
    captureInserts(inserts);

    await expect(
      duplicateMealAction({
        mealId: UUID_MEAL,
        loggedDate: '2026-06-24',
        timezoneOffset: -420,
      })
    ).rejects.toBeInstanceOf(FeatureLockedError);

    expect(assertFeatureAccess).toHaveBeenCalledWith(
      { userId: mockUser.id },
      'relog'
    );
    // Nothing read, nothing written — the refusal happens ahead of the tx.
    expect(mockTxSelect).not.toHaveBeenCalled();
    expect(mockTxInsert).not.toHaveBeenCalled();
  });

  it('rejects an invalid mealId', async () => {
    await expect(
      duplicateMealAction({
        mealId: 'bad',
        loggedDate: '2026-06-24',
        timezoneOffset: -420,
      })
    ).rejects.toThrow();
  });
});
