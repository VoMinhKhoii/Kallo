import { beforeEach, describe, expect, it, vi } from 'vitest';

const confirmAndSaveMealAction = vi.fn();
const loadOwnMeal = vi.fn();
const deleteWhere = vi.fn();
const db = {
  delete: vi.fn(() => ({ where: deleteWhere })),
};

vi.mock('@/lib/actions/meals/confirm-and-save', () => ({
  confirmAndSaveMealAction,
}));
vi.mock(
  '@/lib/actions/meals/persisted-meal-loader/persisted-meal-loader',
  () => ({ loadOwnMeal })
);
vi.mock('@/lib/actions/meals/viewer-scope/viewer-scope', () => ({
  scopeMealResponseForViewer: (_userId: string, response: unknown) => response,
}));
vi.mock('@/lib/infra/db/client', () => ({ db }));

const { Errors } = await import('@/lib/core/errors/catalog');
const { confirmStagedMeal } = await import('@/lib/domain/meals/confirm-staged');

const run = () => confirmStagedMeal('user-1', 'analysis-1', 'meal-1');

beforeEach(() => {
  vi.clearAllMocks();
  deleteWhere.mockResolvedValue(undefined);
  loadOwnMeal.mockResolvedValue(null);
});

describe('confirmStagedMeal', () => {
  it('confirms the staged meal with the client id', async () => {
    confirmAndSaveMealAction.mockResolvedValue({ mealId: 'meal-1' });

    await expect(run()).resolves.toEqual({ mealId: 'meal-1' });
    expect(confirmAndSaveMealAction).toHaveBeenCalledWith({
      analysisId: 'analysis-1',
      mealId: 'meal-1',
    });
    expect(db.delete).not.toHaveBeenCalled();
  });

  it('answers with the saved meal when an overlapping try won the insert, and drops the card', async () => {
    const saved = { id: 'meal-1' };
    confirmAndSaveMealAction.mockRejectedValue(Errors.conflict('taken'));
    loadOwnMeal.mockResolvedValue(saved);

    await expect(run()).resolves.toEqual({ mealId: 'meal-1', meal: saved });
    expect(loadOwnMeal).toHaveBeenCalledWith(db, 'user-1', 'meal-1');
    expect(db.delete).toHaveBeenCalledTimes(1);
  });

  it('keeps the plain conflict for an id the caller does not own, and drops the card', async () => {
    const conflict = Errors.conflict('taken');
    confirmAndSaveMealAction.mockRejectedValue(conflict);

    await expect(run()).rejects.toBe(conflict);
    expect(db.delete).toHaveBeenCalledTimes(1);
  });

  it('never claims a save it cannot read', async () => {
    const conflict = Errors.conflict('taken');
    confirmAndSaveMealAction.mockRejectedValue(conflict);
    loadOwnMeal.mockRejectedValue(new Error('db down'));
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});

    await expect(run()).rejects.toBe(conflict);
    log.mockRestore();
  });

  it('never masks the conflict when dropping the card fails', async () => {
    const conflict = Errors.conflict('taken');
    confirmAndSaveMealAction.mockRejectedValue(conflict);
    deleteWhere.mockRejectedValue(new Error('db down'));
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});

    await expect(run()).rejects.toBe(conflict);
    log.mockRestore();
  });

  it('throws away the staged card on any failed confirm — a retry stages its own', async () => {
    confirmAndSaveMealAction.mockRejectedValue(new Error('boom'));

    await expect(run()).rejects.toThrow('boom');
    expect(db.delete).toHaveBeenCalledTimes(1);
    expect(loadOwnMeal).not.toHaveBeenCalled();
  });
});
