import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { PersistedMeal } from '@/lib/actions/meals/types';
import { fetchMealsByDate } from '@/lib/domain/meals/meals-client';
import {
  checkMealOnDay,
  MealPresenceUnknownError,
  recoverSavedMeal,
} from '../meal-presence';

vi.mock('@/lib/domain/meals/meals-client', () => ({
  fetchMealsByDate: vi.fn(),
}));

const input = { mealId: 'copy-1', date: '2026-12-17', timezoneOffset: -420 };
const meal = (id: string) => ({ id }) as PersistedMeal;

beforeEach(() => vi.mocked(fetchMealsByDate).mockReset());

it('reads the day fresh and finds only the exact meal', async () => {
  vi.mocked(fetchMealsByDate).mockResolvedValue([meal('a'), meal('copy-1')]);

  await expect(checkMealOnDay(input)).resolves.toEqual({
    status: 'present',
    meal: meal('copy-1'),
  });
  expect(fetchMealsByDate).toHaveBeenCalledWith(
    { date: '2026-12-17', timezoneOffset: -420 },
    expect.objectContaining({ cache: 'no-store' })
  );
});

it('tells an absent meal from an unreadable day', async () => {
  vi.mocked(fetchMealsByDate).mockResolvedValueOnce([meal('copy-2')]);
  await expect(checkMealOnDay(input)).resolves.toEqual({ status: 'absent' });

  const error = new Error('offline');
  vi.mocked(fetchMealsByDate).mockRejectedValueOnce(error);
  await expect(checkMealOnDay(input)).resolves.toEqual({
    status: 'unknown',
    error,
  });
});

describe('recoverSavedMeal', () => {
  const lost = new TypeError('Failed to fetch');

  it('returns the exact saved meal after a lost response', async () => {
    vi.mocked(fetchMealsByDate).mockResolvedValue([meal('copy-1')]);
    await expect(recoverSavedMeal(lost, input)).resolves.toEqual({
      mealId: 'copy-1',
      meal: meal('copy-1'),
    });
  });

  it('never takes a conflict as success without the exact meal', async () => {
    const conflict = new Error('duplicate key');
    vi.mocked(fetchMealsByDate).mockResolvedValue([meal('copy-2')]);
    await expect(recoverSavedMeal(conflict, input)).rejects.toBe(conflict);
  });

  it('reports an unreadable day as unconfirmed', async () => {
    const offline = new Error('offline');
    vi.mocked(fetchMealsByDate).mockRejectedValueOnce(offline);
    const error = await recoverSavedMeal(lost, input).catch((e) => e);
    expect(error).toBeInstanceOf(MealPresenceUnknownError);
    expect(error.cause).toBe(offline);
  });
});
