import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock(
  '@/lib/infra/db/schema',
  async () =>
    (await import('@/lib/actions/meals/__tests__/meal-doubles')).schema
);

import {
  LOGGED_AT,
  MOCK_USER,
  mockSelectRouting,
  type StoredTables,
  UUID_1,
  UUID_2,
  UUID_MEAL,
} from '@/lib/actions/meals/__tests__/meal-doubles';
import {
  hydrateMeals,
  loadOwnMeal,
} from '@/lib/actions/meals/persisted-meal-loader/persisted-meal-loader';

function mealRow(id: string, userId: string, overrides = {}) {
  return {
    id,
    userId,
    rawInput: `meal ${id}`,
    mealSlot: 'lunch',
    confidenceOverall: 'high',
    loggedAt: LOGGED_AT,
    entryMode: 'precise',
    cheatSliders: null,
    portionFactor: null,
    alcoholG: null,
    caloriesKcal: 500,
    ...overrides,
  };
}

function itemRow(id: string, mealId: string, order: number) {
  return {
    id,
    mealId,
    ingredientName: `ingredient ${id}`,
    mealItemName: `dish ${order}`,
    mealItemOrder: order,
    foodCompositionId: null,
    estimatedGrams: 100,
    userFacingUnit: null,
    cookingMethod: null,
    matchConfidence: 0.9,
    caloriesKcal: 250,
  };
}

let stored: StoredTables;
const select = vi.fn();
const handle = { select } as never;

beforeEach(() => {
  stored = { meals: [], mealItems: [], mealShares: [] };
  select.mockReset();
  select.mockImplementation(mockSelectRouting(stored));
});

describe('hydrateMeals', () => {
  it('reads nothing for no meals', async () => {
    await expect(hydrateMeals(handle, [])).resolves.toEqual([]);
    expect(select).not.toHaveBeenCalled();
  });

  it('gives each meal its own items and share, in the order the rows came', async () => {
    const first = mealRow(UUID_MEAL, MOCK_USER.id);
    const second = mealRow(UUID_2, MOCK_USER.id, { portionFactor: 2 });
    stored.mealItems = [
      itemRow('item-a', UUID_MEAL, 0),
      itemRow('item-b', UUID_2, 0),
      itemRow('item-c', UUID_MEAL, 1),
    ];
    stored.mealShares = [
      { mealId: UUID_2, id: 'share-2', visibility: 'circle' },
    ];

    const [a, b] = await hydrateMeals(handle, [first, second] as never);

    expect(a.id).toBe(UUID_MEAL);
    expect(a.mealItemGroups.map((group) => group.name)).toEqual([
      'dish 0',
      'dish 1',
    ]);
    expect(a.share).toBeNull();
    expect(a.portionFactor).toBe(1);
    expect(b.id).toBe(UUID_2);
    expect(b.mealItemGroups).toHaveLength(1);
    expect(b.share).toEqual({ shareId: 'share-2', visibility: 'circle' });
    expect(b.portionFactor).toBe(2);
    expect(select).toHaveBeenCalledTimes(2);
  });
});

describe('loadOwnMeal', () => {
  it('holds the owner row through the item and share reads', async () => {
    const rows = [mealRow(UUID_MEAL, MOCK_USER.id)];
    const lock = vi.fn().mockResolvedValue(rows);
    select.mockReturnValueOnce({
      from: () => ({ where: () => ({ for: lock, limit: () => rows }) }),
    });

    await loadOwnMeal(handle, MOCK_USER.id, UUID_MEAL);

    expect(lock).toHaveBeenCalledWith('share');
    expect(lock.mock.invocationCallOrder[0]).toBeLessThan(
      select.mock.invocationCallOrder[1]
    );
  });

  it("returns the caller's meal with its items and share", async () => {
    stored.meals = [mealRow(UUID_MEAL, MOCK_USER.id)];
    stored.mealItems = [itemRow('item-a', UUID_MEAL, 0)];
    stored.mealShares = [
      { mealId: UUID_MEAL, id: 'share-1', visibility: 'circle' },
    ];

    const meal = await loadOwnMeal(handle, MOCK_USER.id, UUID_MEAL);

    expect(meal).toMatchObject({
      id: UUID_MEAL,
      rawInput: `meal ${UUID_MEAL}`,
      loggedAt: LOGGED_AT.toISOString(),
      share: { shareId: 'share-1', visibility: 'circle' },
    });
    expect(meal?.mealItemGroups[0].ingredients[0].id).toBe('item-a');
  });

  it('returns null for a meal another account owns', async () => {
    stored.meals = [mealRow(UUID_MEAL, 'user-456')];

    await expect(
      loadOwnMeal(handle, MOCK_USER.id, UUID_MEAL)
    ).resolves.toBeNull();
    expect(select).toHaveBeenCalledTimes(1);
  });

  it('returns null for an id nobody saved', async () => {
    stored.meals = [mealRow(UUID_MEAL, MOCK_USER.id)];

    await expect(loadOwnMeal(handle, MOCK_USER.id, UUID_1)).resolves.toBeNull();
  });
});
