import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/domain/billing/feature-gate', async (original) => ({
  ...(await original<Record<string, unknown>>()),
  checkFeatureGate: vi.fn().mockResolvedValue({ locked: false }),
}));

const { mockTxDelete, mockTxInsert, mockTxUpdate, mockTxSelect, mockTx } =
  vi.hoisted(() => {
    const mockTxDelete = vi.fn();
    const mockTxInsert = vi.fn();
    const mockTxUpdate = vi.fn();
    const mockTxSelect = vi.fn();
    return {
      mockTxDelete,
      mockTxInsert,
      mockTxUpdate,
      mockTxSelect,
      mockTx: {
        delete: mockTxDelete,
        insert: mockTxInsert,
        update: mockTxUpdate,
        select: mockTxSelect,
      },
    };
  });

vi.mock('@/lib/actions/meals/cheat/confirm', async (importActual) => ({
  ...(await importActual<typeof import('@/lib/actions/meals/cheat/confirm')>()),
  assertCheatConfirmAllowed: vi.fn(),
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

import { confirmAndSaveMealAction } from '@/lib/actions/meals/confirm-and-save';
import { db } from '@/lib/infra/db/client';
import {
  LOGGED_AT,
  mockInsertRouting,
  mockSelectRouting,
  MOCK_USER as mockUser,
  type StoredRow,
  type StoredTables,
  samplePipelineResult,
  UUID_1,
  UUID_2,
  UUID_MEAL,
} from './meal-doubles';

let stored: StoredTables & Required<Pick<StoredTables, 'meals'>>;

function pendingRow(overrides: StoredRow = {}) {
  return {
    id: UUID_1,
    userId: mockUser.id,
    rawInput: 'Phở bò',
    pipelineResult: JSON.parse(JSON.stringify(samplePipelineResult)),
    loggedAt: LOGGED_AT,
    isBackfilled: false,
    ...overrides,
  };
}

function deleteReturns(rows: StoredRow[]) {
  mockTxDelete.mockReturnValueOnce({
    where: vi.fn().mockReturnValue({
      returning: vi.fn().mockResolvedValue(rows),
    }),
  });
}

function storeConfirmedMeal(captured: unknown[], mealId: string) {
  stored.meals.push({
    entryMode: 'precise',
    portionFactor: 1,
    cheatSliders: null,
    ...(captured[0] as StoredRow),
  });
  for (const rows of captured.slice(1)) {
    stored.mealItems?.push(...(rows as StoredRow[]));
  }
  stored.mealShares?.push({ mealId, id: 'share-1', visibility: 'circle' });
}

beforeEach(() => {
  vi.clearAllMocks();
  stored = {
    meals: [],
    mealItems: [],
    mealShares: [],
    userProfiles: [{ userId: mockUser.id, autoShareToCircle: true }],
  };
  mockTxSelect.mockImplementation(mockSelectRouting(stored));
  mockTxInsert.mockImplementation(mockInsertRouting());
});

describe('confirmAndSaveMealAction replayed after its response was lost', () => {
  it('returns the meal the first confirm saved and inserts nothing', async () => {
    const captured: unknown[] = [];
    mockTxInsert.mockImplementation(mockInsertRouting(captured));
    deleteReturns([pendingRow()]);
    const first = await confirmAndSaveMealAction({
      analysisId: UUID_1,
      mealId: UUID_MEAL,
    });
    storeConfirmedMeal(captured, UUID_MEAL);
    mockTxInsert.mockClear();
    mockTxUpdate.mockClear();

    deleteReturns([]);
    const replay = await confirmAndSaveMealAction({
      analysisId: UUID_1,
      mealId: UUID_MEAL,
    });

    expect(replay.mealId).toBe(UUID_MEAL);
    expect(replay).toEqual({
      mealId: first.mealId,
      meal: { ...first.meal, portionFactor: 1 },
    });
    expect(mockTxInsert).not.toHaveBeenCalled();
    expect(mockTxUpdate).not.toHaveBeenCalled();
    expect(db.select).not.toHaveBeenCalled();
  });

  it('returns the saved meal when the pending row is still there, and consumes it', async () => {
    const captured: unknown[] = [];
    mockTxInsert.mockImplementation(mockInsertRouting(captured));
    deleteReturns([pendingRow()]);
    const first = await confirmAndSaveMealAction({
      analysisId: UUID_1,
      mealId: UUID_MEAL,
    });
    storeConfirmedMeal(captured, UUID_MEAL);
    mockTxInsert.mockClear();
    mockTxDelete.mockClear();

    deleteReturns([pendingRow({ id: UUID_2 })]);
    const replay = await confirmAndSaveMealAction({
      analysisId: UUID_2,
      mealId: UUID_MEAL,
    });

    expect(replay).toEqual({
      mealId: first.mealId,
      meal: { ...first.meal, portionFactor: 1 },
    });
    expect(mockTxDelete).toHaveBeenCalledTimes(1);
    expect(mockTxInsert).not.toHaveBeenCalled();
    expect(mockTxUpdate).not.toHaveBeenCalled();
  });

  it("ends in CONFLICT for another account's meal id with a pending row", async () => {
    stored.meals.push({
      id: UUID_MEAL,
      userId: 'user-456',
      rawInput: 'Phở bò',
      mealSlot: 'lunch',
      confidenceOverall: 'high',
      loggedAt: LOGGED_AT,
      entryMode: 'precise',
      cheatSliders: null,
      portionFactor: 1,
    });
    mockTxInsert.mockImplementation(() => ({
      values: () => ({
        returning: () =>
          Promise.reject(
            Object.assign(new Error('Failed query'), {
              cause: { code: '23505', constraint_name: 'meals_pkey' },
            })
          ),
      }),
    }));
    deleteReturns([pendingRow()]);

    await expect(
      confirmAndSaveMealAction({ analysisId: UUID_1, mealId: UUID_MEAL })
    ).rejects.toMatchObject({ code: 'CONFLICT', status: 409 });
  });

  it('returns a saved cheat meal on replay, with its sliders and no items', async () => {
    const cheatSliders = {
      spec: { mealSlot: 'dinner', confidence: 'medium', sliders: [] },
      levels: {},
    };
    stored.meals.push({
      id: UUID_MEAL,
      userId: mockUser.id,
      rawInput: 'Korean BBQ buffet',
      mealSlot: 'dinner',
      confidenceOverall: 'medium',
      loggedAt: LOGGED_AT,
      entryMode: 'cheat',
      cheatSliders,
      portionFactor: 1,
      caloriesKcal: 1120,
      proteinG: 120,
      fatG: 40,
      alcoholG: 40,
    });
    deleteReturns([]);

    const replay = await confirmAndSaveMealAction({
      analysisId: UUID_1,
      mealId: UUID_MEAL,
      levels: { protein: 10 },
    });

    expect(replay.mealId).toBe(UUID_MEAL);
    expect(replay.meal).toMatchObject({
      id: UUID_MEAL,
      entryMode: 'cheat',
      cheatSliders,
      alcoholG: 40,
      mealItemGroups: [],
      share: null,
    });
    expect(replay.meal.nutrition.caloriesKcal).toBe(1120);
    expect(mockTxInsert).not.toHaveBeenCalled();
    expect(mockTxUpdate).not.toHaveBeenCalled();
  });

  it.each([
    ['a meal id that belongs to another user', 'user-456', UUID_MEAL],
    ['no meal id', mockUser.id, undefined],
    ['a meal id nobody saved', mockUser.id, UUID_2],
  ])('still throws for %s', async (_name, ownerId, mealId) => {
    stored.meals.push({
      id: UUID_MEAL,
      userId: ownerId,
      rawInput: 'Phở bò',
      mealSlot: 'lunch',
      confidenceOverall: 'high',
      loggedAt: LOGGED_AT,
      entryMode: 'precise',
      cheatSliders: null,
      portionFactor: 1,
    });
    deleteReturns([]);

    await expect(
      confirmAndSaveMealAction({ analysisId: UUID_1, mealId })
    ).rejects.toThrow('Phân tích không tồn tại hoặc đã được lưu.');
    expect(mockTxInsert).not.toHaveBeenCalled();
  });
});
