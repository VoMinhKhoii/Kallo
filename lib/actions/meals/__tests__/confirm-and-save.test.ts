import type { Mock } from 'vitest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const micronutrientGate = vi.hoisted(() =>
  vi.fn().mockResolvedValue({ locked: false })
);
vi.mock('@/lib/domain/billing/feature-gate', async (original) => ({
  ...(await original<Record<string, unknown>>()),
  checkFeatureGate: micronutrientGate,
}));

import type { PipelineResult } from '@/lib/ai/types/result';

// ---------------------------------------------------------------------------
// Mocks
// ---------------------------------------------------------------------------

const { mockTxDelete, mockTxInsert, mockTxUpdate, mockTxSelect, mockTx } =
  vi.hoisted(() => {
    const mockTxDelete = vi.fn();
    const mockTxInsert = vi.fn();
    const mockTxUpdate = vi.fn();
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

// Only the premium gate is stubbed out of cheat/confirm; `confirmCheatMeal`
// itself stays real so the cheat branch keeps being exercised for what it
// writes. Its own behaviour (kill-switch, entry-mode resolution) is covered in
// cheat/__tests__/confirm-gate.test.ts.
const assertCheatConfirmAllowed = vi.hoisted(() => vi.fn());
vi.mock('@/lib/actions/meals/cheat/confirm', async (importActual) => ({
  ...(await importActual<typeof import('@/lib/actions/meals/cheat/confirm')>()),
  assertCheatConfirmAllowed,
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

import { confirmAndSaveMealAction } from '@/lib/actions/meals/confirm-and-save';
import { FeatureLockedError } from '@/lib/core/errors/app-error';
import { requireAuthAndProfile } from '@/lib/infra/auth/session';
import { db } from '@/lib/infra/db/client';
import {
  LOGGED_AT,
  makeBoundedNutrition,
  mockInsertRouting,
  MOCK_USER as mockUser,
  samplePipelineResult,
  UUID_1,
  UUID_2,
  UUID_MEAL,
} from './meal-doubles';

describe('confirmAndSaveMealAction', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('should throw when pending analysis not found', async () => {
    // DELETE RETURNING returns empty array
    mockTxDelete.mockReturnValue({
      where: vi.fn().mockReturnValue({
        returning: vi.fn().mockResolvedValue([]),
      }),
    });

    await expect(
      confirmAndSaveMealAction({ analysisId: UUID_1 })
    ).rejects.toThrow('Phân tích không tồn tại');
  });

  it('should insert meal and items inside transaction', async () => {
    // DELETE RETURNING returns the pending row
    mockTxDelete.mockReturnValue({
      where: vi.fn().mockReturnValue({
        returning: vi.fn().mockResolvedValue([
          {
            id: UUID_1,
            userId: mockUser.id,
            rawInput: 'Phở bò',
            pipelineResult: samplePipelineResult,
            loggedAt: LOGGED_AT,
          },
        ]),
      }),
    });

    // INSERT routing: meals + mealShares (default circle share) + mealItems
    mockTxInsert.mockImplementation(mockInsertRouting());

    // UPDATE for unmatched — not called in this case (empty array)
    mockTxUpdate.mockReturnValue({
      set: vi.fn().mockReturnValue({
        where: vi.fn().mockReturnValue({
          catch: vi.fn(),
        }),
      }),
    });

    const result = await confirmAndSaveMealAction({
      analysisId: UUID_1,
    });

    // Returns the saved meal alongside the id so the client can reconcile its
    // optimistic card without a follow-up day refetch.
    expect(result).toMatchObject({ mealId: UUID_MEAL });
    expect(result.meal.id).toBe(UUID_MEAL);
    expect(result.meal.nutrition).toBeDefined();
    // Auto-shared (this owner opted in) — the confirm response carries it.
    expect(result.meal.share).toEqual({
      shareId: 'share-1',
      visibility: 'circle',
    });
    // INSERT called three times: meals + mealShares + mealItems
    expect(mockTxInsert).toHaveBeenCalledTimes(3);
  });

  it('does not share a confirmed meal when the profile opts out', async () => {
    vi.mocked(requireAuthAndProfile).mockResolvedValueOnce({
      user: mockUser,
      profile: { goal: 'cutting', aggression: '0.5' },
    } as never);
    // The opt-out is read in-transaction, not from the auth-time profile row.
    mockTxSelect.mockImplementationOnce(() => ({
      from: vi.fn().mockReturnValue({
        where: vi.fn().mockReturnValue(
          // Thenable + .for('update') — the share helper locks the row. The owner
          // has opted in to auto-share (the column default is off).
          Object.assign(Promise.resolve([{ autoShareToCircle: false }]), {
            for: vi.fn().mockResolvedValue([{ autoShareToCircle: false }]),
          })
        ),
      }),
    }));
    mockTxDelete.mockReturnValue({
      where: vi.fn().mockReturnValue({
        returning: vi.fn().mockResolvedValue([
          {
            id: UUID_1,
            userId: mockUser.id,
            rawInput: 'Phở bò',
            pipelineResult: samplePipelineResult,
            loggedAt: LOGGED_AT,
          },
        ]),
      }),
    });
    mockTxInsert.mockImplementation(mockInsertRouting());

    const result = await confirmAndSaveMealAction({ analysisId: UUID_1 });

    const insertedIntoMealShares = mockTxInsert.mock.calls.some(
      ([table]) => table?.id === 'mealShares.id'
    );
    expect(insertedIntoMealShares).toBe(false);
    expect(result.meal.share).toBeNull();
  });

  it('persists the client-provided meal id when supplied', async () => {
    const capturedValues: unknown[] = [];

    mockTxDelete.mockReturnValue({
      where: vi.fn().mockReturnValue({
        returning: vi.fn().mockResolvedValue([
          {
            id: UUID_2,
            userId: mockUser.id,
            rawInput: 'Phở bò',
            pipelineResult: JSON.parse(JSON.stringify(samplePipelineResult)),
            loggedAt: LOGGED_AT,
          },
        ]),
      }),
    });

    mockTxInsert.mockImplementation(mockInsertRouting(capturedValues));

    await confirmAndSaveMealAction({ analysisId: UUID_2, mealId: UUID_MEAL });

    const mealRow = capturedValues[0] as Record<string, unknown>;
    expect(mealRow.id).toBe(UUID_MEAL);
  });

  it('links the saved meal to the analysis request that produced it', async () => {
    const capturedValues: unknown[] = [];
    mockTxDelete.mockReturnValue({
      where: vi.fn().mockReturnValue({
        returning: vi.fn().mockResolvedValue([
          {
            id: UUID_2,
            userId: mockUser.id,
            rawInput: 'Phở bò',
            pipelineResult: JSON.parse(JSON.stringify(samplePipelineResult)),
            loggedAt: LOGGED_AT,
            pipelineRequestId: UUID_1,
          },
        ]),
      }),
    });
    mockTxInsert.mockImplementation(mockInsertRouting(capturedValues));

    await confirmAndSaveMealAction({ analysisId: UUID_2 });

    const mealRow = capturedValues[0] as Record<string, unknown>;
    expect(mealRow.pipelineRequestId).toBe(UUID_1);
  });

  it.each([
    ['precise', JSON.parse(JSON.stringify(samplePipelineResult))],
    [
      'cheat',
      {
        entryMode: 'cheat',
        spec: { mealSlot: 'lunch', confidence: 'medium', sliders: [] },
      },
    ],
  ])('carries a %s card staged for a past day onto the meal', async (entryMode, pipelineResult) => {
    // The Circle feed hides the share time of a meal logged for a past day;
    // the stamp records that on the staged row, and only confirm can carry it.
    const capturedValues: unknown[] = [];
    mockTxDelete.mockReturnValue({
      where: vi.fn().mockReturnValue({
        returning: vi.fn().mockResolvedValue([
          {
            id: UUID_2,
            userId: mockUser.id,
            rawInput: 'Cơm tấm',
            entryMode,
            pipelineResult,
            loggedAt: LOGGED_AT,
            isBackfilled: true,
          },
        ]),
      }),
    });
    mockTxInsert.mockImplementation(mockInsertRouting(capturedValues));

    await confirmAndSaveMealAction({ analysisId: UUID_2, levels: {} });

    const mealRow = capturedValues[0] as Record<string, unknown>;
    expect(mealRow.entryMode ?? 'precise').toBe(entryMode);
    expect(mealRow.isBackfilled).toBe(true);
  });

  it('resolves cheat-meal nutrition from slider levels and inserts zero items', async () => {
    const capturedValues: Record<string, unknown>[] = [];
    const cheatSpec = {
      mealSlot: 'dinner' as const,
      confidence: 'medium' as const,
      sliders: [
        {
          key: 'protein' as const,
          label: 'Thịt',
          defaultLevel: 5,
          anchors: [
            { level: 0, label: 'không', proteinG: 0 },
            { level: 10, label: 'tiệc thịt', proteinG: 120 },
          ],
        },
        {
          key: 'fat' as const,
          label: 'Độ béo',
          defaultLevel: 5,
          anchors: [
            { level: 0, label: 'nạc', fatG: 0 },
            { level: 10, label: 'mỡ', fatG: 80 },
          ],
        },
        {
          key: 'drinks' as const,
          label: 'Đồ uống',
          defaultLevel: 0,
          anchors: [
            { level: 0, label: 'không', alcoholG: 0 },
            { level: 10, label: 'bia', alcoholG: 40 },
          ],
        },
      ],
    };

    mockTxDelete.mockReturnValue({
      where: vi.fn().mockReturnValue({
        returning: vi.fn().mockResolvedValue([
          {
            id: UUID_1,
            userId: mockUser.id,
            rawInput: 'Korean BBQ buffet',
            entryMode: 'cheat',
            pipelineResult: { entryMode: 'cheat', spec: cheatSpec },
            loggedAt: LOGGED_AT,
          },
        ]),
      }),
    });

    mockTxInsert.mockImplementation(
      mockInsertRouting(capturedValues as unknown[])
    );

    const result = await confirmAndSaveMealAction({
      analysisId: UUID_1,
      // protein 10 → 120g, fat 5 → 40g, drinks 10 → 40g alcohol
      levels: { protein: 10, fat: 5, drinks: 10 },
    });

    expect(result.mealId).toBe(UUID_MEAL);
    // The confirm response carries the authoritative saved cheat meal so the
    // client reconciles in place (no day refetch) — same contract as precise.
    expect(result.meal.entryMode).toBe('cheat');
    expect(result.meal.alcoholG).toBe(40);
    expect(result.meal.nutrition.caloriesKcal).toBe(1120);
    expect(result.meal.mealItemGroups).toEqual([]);
    // Auto-shared for an opted-in owner, just like a precise meal.
    expect(result.meal.share).toEqual({
      shareId: 'share-1',
      visibility: 'circle',
    });
    // meals row + mealShares row — no meal_items insert for a cheat meal.
    expect(mockTxInsert).toHaveBeenCalledTimes(2);

    const mealRow = capturedValues[0];
    expect(mealRow.entryMode).toBe('cheat');
    expect(mealRow.proteinG).toBe(120);
    expect(mealRow.fatG).toBe(40);
    expect(mealRow.alcoholG).toBe(40);
    // 4*120 + 9*40 + 7*40 = 480 + 360 + 280 = 1120
    expect(mealRow.caloriesKcal).toBe(1120);
    expect(mealRow.mealSlot).toBe('dinner');
  });

  it.each([
    [
      "binds a card staged from a friend's offer to the meal it became",
      UUID_2,
      1,
    ],
    ['writes no invite at all for an ordinary cheat re-log', null, 0],
  ])('%s', async (_name, sourceInviteId, expectedUpdates) => {
    // `accepted_meal_id` is what separates "took the offer and ate it" from
    // "took the offer and walked away". The precise accept writes it inline;
    // a cheat offer has no meal at the moment it is taken, so the binding has
    // to happen here. Get this wrong and `releaseInvite` starts handing back
    // offers the recipient already has in their diary.
    const capturedValues: Record<string, unknown>[] = [];
    mockTxDelete.mockReturnValue({
      where: vi.fn().mockReturnValue({
        returning: vi.fn().mockResolvedValue([
          {
            id: UUID_1,
            userId: mockUser.id,
            rawInput: 'Buffet nướng',
            entryMode: 'cheat',
            pipelineResult: {
              entryMode: 'cheat',
              spec: {
                mealSlot: 'dinner' as const,
                confidence: 'medium' as const,
                sliders: [],
              },
            },
            loggedAt: LOGGED_AT,
            sourceInviteId,
          },
        ]),
      }),
    });
    mockTxInsert.mockImplementation(
      mockInsertRouting(capturedValues as unknown[])
    );
    const boundTo: Record<string, unknown>[] = [];
    const targets: unknown[] = [];
    mockTxUpdate.mockReturnValue({
      set: vi.fn((vals: Record<string, unknown>) => {
        boundTo.push(vals);
        return {
          where: vi.fn((predicate: unknown) => {
            targets.push(predicate);
            return Promise.resolve(undefined);
          }),
        };
      }),
    });

    await confirmAndSaveMealAction({ analysisId: UUID_1, levels: {} });

    expect(boundTo).toHaveLength(expectedUpdates);
    if (expectedUpdates > 0) {
      expect(boundTo[0]).toEqual({ acceptedMealId: UUID_MEAL });
      // WHICH invite, not just that one was written. Binding the analysis id
      // (they are both uuids in scope here) would satisfy every other
      // assertion in this test and point the offer at nothing.
      const target = JSON.stringify(targets[0]);
      expect(target).toContain(sourceInviteId as string);
      expect(target).not.toContain(UUID_1);
    }
  });

  it('should reject invalid UUID', async () => {
    await expect(
      confirmAndSaveMealAction({ analysisId: 'not-a-uuid' })
    ).rejects.toThrow();
  });

  it('should reject invalid persisted profile nutrition settings', async () => {
    vi.mocked(requireAuthAndProfile).mockResolvedValueOnce({
      user: mockUser,
      profile: {
        goal: 'recomp',
        aggression: '0.5',
      } as never,
    } as never);

    mockTxDelete.mockReturnValue({
      where: vi.fn().mockReturnValue({
        returning: vi.fn().mockResolvedValue([
          {
            id: UUID_1,
            userId: mockUser.id,
            rawInput: 'Phở bò',
            pipelineResult: samplePipelineResult,
            loggedAt: LOGGED_AT,
          },
        ]),
      }),
    });

    await expect(
      confirmAndSaveMealAction({ analysisId: UUID_1 })
    ).rejects.toThrow();
    expect(mockTxInsert).not.toHaveBeenCalled();
  });

  it('should persist goal-adjusted macros as single values', async () => {
    const capturedValues: unknown[] = [];

    mockTxDelete.mockReturnValue({
      where: vi.fn().mockReturnValue({
        returning: vi.fn().mockResolvedValue([
          {
            id: UUID_2,
            userId: mockUser.id,
            rawInput: 'Phở bò',
            pipelineResult: JSON.parse(JSON.stringify(samplePipelineResult)),
            loggedAt: LOGGED_AT,
          },
        ]),
      }),
    });

    mockTxInsert.mockImplementation(mockInsertRouting(capturedValues));

    await confirmAndSaveMealAction({
      analysisId: UUID_2,
      edits: [
        { mealItemOrder: 0, ingredientIndex: 0, newGrams: 400 }, // double from 200g
      ],
    });

    // The meal_items insert should have scaled calories for the first ingredient
    // Original: 300 mid, doubled (400/200=2x) → 600 mid
    const mealItemRows = capturedValues[1] as Record<string, unknown>[];
    expect(mealItemRows).toBeDefined();
    expect(Array.isArray(mealItemRows)).toBe(true);

    const firstItem = mealItemRows[0] as Record<string, unknown>;
    expect(firstItem.caloriesKcal).toBe(620); // cutting @ 0.5 => 600 + 0.5 * (640 - 600)
    expect(firstItem.proteinG).toBe(9); // cutting @ 0.5 => 10 + 0.5 * (8 - 10)

    const mealRow = capturedValues[0] as Record<string, unknown>;
    expect(mealRow.loggedAt).toBe(LOGGED_AT);
    expect(mealRow.caloriesKcal).toBe(830);
    expect(mealRow.proteinG).toBe(34);
  });

  it.each([
    false,
    true,
  ])('persists scaled micros and scopes the response (locked=%s)', async (locked) => {
    micronutrientGate.mockResolvedValueOnce({ locked });
    const capturedValues: unknown[] = [];
    const pipelineResult = JSON.parse(
      JSON.stringify(samplePipelineResult)
    ) as PipelineResult;
    pipelineResult.mealItems[0].ingredients[0].boundedNutrition.sodiumMg = {
      low: 120,
      mid: 120,
      high: 120,
    };

    mockTxDelete.mockReturnValue({
      where: vi.fn().mockReturnValue({
        returning: vi.fn().mockResolvedValue([
          {
            id: UUID_2,
            userId: mockUser.id,
            rawInput: 'Phở bò',
            pipelineResult,
            loggedAt: LOGGED_AT,
          },
        ]),
      }),
    });

    mockTxInsert.mockImplementation(mockInsertRouting(capturedValues));

    const result = await confirmAndSaveMealAction({
      analysisId: UUID_2,
      edits: [{ mealItemOrder: 0, ingredientIndex: 0, newGrams: 400 }],
    });
    expect(result.meal.nutrition.sodiumMg).toBe(locked ? null : 240);
    expect(result.meal.mealItemGroups[0].nutrition.sodiumMg).toBe(
      locked ? null : 240
    );
    expect(
      result.meal.mealItemGroups[0].ingredients[0].nutrition.sodiumMg
    ).toBe(locked ? null : 240);
    expect(micronutrientGate).toHaveBeenCalledExactlyOnceWith(
      { userId: mockUser.id },
      'micronutrients'
    );

    const mealItemRows = capturedValues[1] as Record<string, unknown>[];
    const firstItem = mealItemRows[0] as Record<string, unknown>;
    expect(firstItem.sodiumMg).toBe(240);

    const mealRow = capturedValues[0] as Record<string, unknown>;
    expect(mealRow.sodiumMg).toBe(240);
  });

  it('scales every ingredient when a whole-dish edit omits ingredientIndex', async () => {
    const capturedValues: unknown[] = [];

    mockTxDelete.mockReturnValue({
      where: vi.fn().mockReturnValue({
        returning: vi.fn().mockResolvedValue([
          {
            id: UUID_2,
            userId: mockUser.id,
            rawInput: 'Phở bò',
            pipelineResult: JSON.parse(JSON.stringify(samplePipelineResult)),
            loggedAt: LOGGED_AT,
          },
        ]),
      }),
    });

    mockTxInsert.mockImplementation(mockInsertRouting(capturedValues));

    // Dish total is 200g + 100g = 300g; doubling to 600g should scale both
    // ingredients by 2x (goal adjustment is linear, so outputs double too).
    await confirmAndSaveMealAction({
      analysisId: UUID_2,
      edits: [{ mealItemOrder: 0, newGrams: 600 }],
    });

    const mealItemRows = capturedValues[1] as Record<string, unknown>[];
    const [first, second] = mealItemRows;

    // Both ingredients scaled (the second proves it's a whole-dish edit).
    expect(first.estimatedGrams).toBe(400);
    expect(second.estimatedGrams).toBe(200);
    expect(first.caloriesKcal).toBe(620); // baseline 310 → 2x
    expect(second.caloriesKcal).toBe(420); // baseline 210 → 2x

    const mealRow = capturedValues[0] as Record<string, unknown>;
    expect(mealRow.caloriesKcal).toBe(1040); // baseline 520 → 2x
  });

  it('saves an alcoholic row’s ethanol grams, scaled by a gram edit', async () => {
    const capturedValues: unknown[] = [];
    const pipelineResult = JSON.parse(
      JSON.stringify(samplePipelineResult)
    ) as PipelineResult;
    // The second ingredient stands in for a beer: 10 g ethanol at 100 g.
    pipelineResult.mealItems[0].ingredients[1].alcoholG = 10;

    mockTxDelete.mockReturnValue({
      where: vi.fn().mockReturnValue({
        returning: vi.fn().mockResolvedValue([
          {
            id: UUID_2,
            userId: mockUser.id,
            rawInput: 'Phở bò và bia',
            pipelineResult,
            loggedAt: LOGGED_AT,
          },
        ]),
      }),
    });
    mockTxInsert.mockImplementation(mockInsertRouting(capturedValues));

    const result = await confirmAndSaveMealAction({
      analysisId: UUID_2,
      edits: [{ mealItemOrder: 0, ingredientIndex: 1, newGrams: 300 }],
    });

    const mealRow = capturedValues[0] as Record<string, unknown>;
    expect(mealRow.alcoholG).toBe(30);
    expect(result.meal.alcoholG).toBe(30);
    // Kept per item too, so later edits can re-sum it exactly.
    const itemRows = capturedValues[1] as Record<string, unknown>[];
    expect(itemRows.map((row) => row.alcoholG)).toEqual([null, 30]);
  });

  it('saves a null alcohol_g when no row carries alcohol', async () => {
    const capturedValues: unknown[] = [];
    mockTxDelete.mockReturnValue({
      where: vi.fn().mockReturnValue({
        returning: vi.fn().mockResolvedValue([
          {
            id: UUID_2,
            userId: mockUser.id,
            rawInput: 'Phở bò',
            pipelineResult: JSON.parse(JSON.stringify(samplePipelineResult)),
            loggedAt: LOGGED_AT,
          },
        ]),
      }),
    });
    mockTxInsert.mockImplementation(mockInsertRouting(capturedValues));

    const result = await confirmAndSaveMealAction({ analysisId: UUID_2 });

    expect((capturedValues[0] as Record<string, unknown>).alcoholG).toBeNull();
    expect(result.meal.alcoholG).toBeNull();
  });

  it('keeps nutrition intact when a gram edit targets a zero-base dish', async () => {
    // A relogged item whose source row had null `estimated_grams` reaches the
    // pipeline result with estimatedGrams 0. A gram edit on it must NOT scale
    // its (authoritative, copied) macros to zero — it records the new grams and
    // leaves nutrition unchanged.
    const capturedValues: unknown[] = [];
    const pipelineResult = JSON.parse(
      JSON.stringify(samplePipelineResult)
    ) as PipelineResult;
    // Single-ingredient dish with unknown weight but real, frozen macros.
    pipelineResult.mealItems[0].ingredients = [
      {
        ...pipelineResult.mealItems[0].ingredients[0],
        estimatedGrams: 0,
        rawEquivalentGrams: 0,
        boundedNutrition: makeBoundedNutrition({
          caloriesKcal: { low: 215, mid: 215, high: 215 },
          carbohydrateG: { low: 51, mid: 51, high: 51 },
        }),
      },
    ];

    mockTxDelete.mockReturnValue({
      where: vi.fn().mockReturnValue({
        returning: vi.fn().mockResolvedValue([
          {
            id: UUID_2,
            userId: mockUser.id,
            rawInput: 'Khoai lang',
            pipelineResult,
            loggedAt: LOGGED_AT,
          },
        ]),
      }),
    });
    mockTxInsert.mockImplementation(mockInsertRouting(capturedValues));

    await confirmAndSaveMealAction({
      analysisId: UUID_2,
      edits: [{ mealItemOrder: 0, newGrams: 150 }],
    });

    const mealItemRows = capturedValues[1] as Record<string, unknown>[];
    const firstItem = mealItemRows[0] as Record<string, unknown>;
    // Grams recorded, macros preserved (NOT zeroed).
    expect(firstItem.estimatedGrams).toBe(150);
    expect(firstItem.caloriesKcal).toBe(215);
    expect(firstItem.carbohydrateG).toBe(51);
  });

  // -------------------------------------------------------------------------
  // Premium: cheat_meal on the confirm path
  // -------------------------------------------------------------------------

  it('runs the cheat gate before the transaction opens', async () => {
    mockTxDelete.mockReturnValue({
      where: vi.fn().mockReturnValue({
        returning: vi.fn().mockResolvedValue([]),
      }),
    });

    await expect(
      confirmAndSaveMealAction({ analysisId: UUID_1 })
    ).rejects.toThrow('Phân tích không tồn tại');

    expect(assertCheatConfirmAllowed).toHaveBeenCalledWith(mockUser.id, UUID_1);
    // The gate resolved BEFORE the transaction — an entitlement read inside an
    // open tx can deadlock a pool that defaults to two connections.
    const gateOrder = assertCheatConfirmAllowed.mock.invocationCallOrder[0];
    const txOrder = (db.transaction as unknown as Mock).mock
      .invocationCallOrder[0];
    expect(gateOrder).toBeLessThan(txOrder);
  });

  it('a locked cheat confirm writes nothing and consumes no pending row', async () => {
    assertCheatConfirmAllowed.mockRejectedValueOnce(
      new FeatureLockedError('cheat_meal', 'not_entitled', 'locked')
    );

    await expect(
      confirmAndSaveMealAction({ analysisId: UUID_1, levels: {} })
    ).rejects.toBeInstanceOf(FeatureLockedError);

    expect(db.transaction).not.toHaveBeenCalled();
    expect(mockTxDelete).not.toHaveBeenCalled();
    expect(mockTxInsert).not.toHaveBeenCalled();
  });
});

describe('confirmAndSaveMealAction replayed after its response was lost', () => {
  type Row = Record<string, unknown>;
  const stored = {
    meals: [] as Row[],
    items: [] as Row[],
    shares: [] as Row[],
  };
  const defaultSelect = mockTxSelect.getMockImplementation();

  function rowsFor(table: { id?: string }, predicate: string): Row[] {
    if (table?.id === 'meals.id') {
      return stored.meals.filter(
        (row) =>
          predicate.includes(row.id as string) &&
          predicate.includes(row.userId as string)
      );
    }
    if (table?.id === 'mealItems.id') {
      return stored.items.filter((row) =>
        predicate.includes(row.mealId as string)
      );
    }
    if (table?.id === 'mealShares.id') {
      return stored.shares.filter((row) =>
        predicate.includes(row.mealId as string)
      );
    }
    return [{ autoShareToCircle: true }];
  }

  function pendingRow(overrides: Row = {}) {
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

  function deleteReturns(rows: Row[]) {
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
      ...(captured[0] as Row),
    });
    for (const rows of captured.slice(1)) {
      stored.items.push(...(rows as Row[]));
    }
    stored.shares.push({ mealId, id: 'share-1', visibility: 'circle' });
  }

  beforeEach(() => {
    vi.clearAllMocks();
    stored.meals = [];
    stored.items = [];
    stored.shares = [];
    mockTxSelect.mockImplementation((() => ({
      from: vi.fn((table: { id?: string }) => ({
        where: vi.fn((predicate: unknown) => {
          const rows = rowsFor(table, JSON.stringify(predicate));
          return Object.assign(Promise.resolve(rows), {
            limit: vi.fn().mockResolvedValue(rows),
            for: vi.fn().mockResolvedValue(rows),
          });
        }),
      })),
    })) as never);
    mockTxInsert.mockImplementation(mockInsertRouting());
  });

  afterEach(() => {
    if (defaultSelect) mockTxSelect.mockImplementation(defaultSelect);
  });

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
