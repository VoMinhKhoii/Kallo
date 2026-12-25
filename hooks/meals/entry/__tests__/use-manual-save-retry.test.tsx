// @vitest-environment jsdom
import { renderHook, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  type ManualSave,
  useManualSave,
  useManualSubmit,
} from '@/hooks/meals/entry/use-manual-submit';
import type { useSaveManualMeal } from '@/hooks/meals/mutations/use-save-manual-meal';
import type {
  IngredientSearchResult,
  ManualMealItem,
  ManualMealRow,
} from '@/lib/domain/logging/manual-logging';
import type { MealInputHandle } from '@/lib/domain/logging/meal-input-handle';
import {
  ManualSaveBusyError,
  SaveNotSentError,
} from '@/lib/domain/meals/save/manual-save-attempt';

const { toast, track } = vi.hoisted(() => ({
  toast: { success: vi.fn(), error: vi.fn() },
  track: vi.fn(),
}));
vi.mock('sonner', () => ({ toast }));
vi.mock('@/lib/infra/telemetry/analytics/track', () => ({ track }));

afterEach(() => {
  vi.clearAllMocks();
});

const rice: IngredientSearchResult = {
  id: 'fct-rice',
  namePrimary: 'Cơm trắng',
  nameEn: null,
  nameAlt: null,
  state: 'cooked',
  similarity: 1,
  per100g: { caloriesKcal: 130, proteinG: 2.7, carbohydrateG: 28, fatG: 0.3 },
};

const plate: ManualMealItem[] = [{ ingredient: rice, grams: 150 }];

type Mutate = (variables: { mealId: string }) => Promise<unknown>;

function setup(
  mutate: Mutate,
  initial = { userId: 'user-a', selectedDate: '2026-06-12' }
) {
  const mutateAsync = vi.fn(mutate);
  const { result, rerender } = renderHook(
    (props: { userId: string; selectedDate: string }) =>
      useManualSave({
        saveManualMeal: {
          mutateAsync,
          userId: props.userId,
        } as unknown as ReturnType<typeof useSaveManualMeal>,
        selectedDate: props.selectedDate,
        scrollToBottom: () => {},
      }),
    { initialProps: initial }
  );
  const ids = () =>
    mutateAsync.mock.calls.map(
      (call) => (call[0] as { mealId: string }).mealId
    );
  return { result, rerender, mutateAsync, ids };
}

const fail: Mutate = async () => {
  throw new Error('lost');
};

describe('useManualSave — one meal id per unsaved draft', () => {
  it('retries an unchanged draft with the same id', async () => {
    const { result, ids } = setup(fail);
    await expect(result.current(plate, ' Trưa ', ['r1'])).rejects.toThrow();
    await expect(result.current(plate, 'Trưa', ['r1'])).rejects.toThrow();
    expect(ids()).toHaveLength(2);
    expect(ids()[1]).toBe(ids()[0]);
  });

  it.each([
    ['grams', [{ ingredient: rice, grams: 200 }], 'Trưa', ['r1']],
    ['label', [{ ingredient: rice, grams: 150, label: 'cơm' }], 'Trưa', ['r1']],
    ['name', plate, 'Tối', ['r1']],
    ['plate', plate, 'Trưa', ['r9']],
  ] as const)(
    'starts a new id after a changed %s',
    async (_edit, items, name, rowIds) => {
      const { result, ids } = setup(fail);
      await expect(result.current(plate, 'Trưa', ['r1'])).rejects.toThrow();
      await expect(
        result.current([...items], name, [...rowIds])
      ).rejects.toThrow();
      expect(ids()[1]).not.toBe(ids()[0]);
    }
  );

  it('starts a new id for another account or another day', async () => {
    const { result, rerender, ids } = setup(fail);
    await expect(result.current(plate, '', ['r1'])).rejects.toThrow();
    rerender({ userId: 'user-b', selectedDate: '2026-06-12' });
    await expect(result.current(plate, '', ['r1'])).rejects.toThrow();
    rerender({ userId: 'user-b', selectedDate: '2026-06-13' });
    await expect(result.current(plate, '', ['r1'])).rejects.toThrow();
    expect(new Set(ids()).size).toBe(3);
  });

  it('lets the same meal be logged again on purpose once it saved', async () => {
    let calls = 0;
    const { result, ids } = setup(async () => {
      calls += 1;
      if (calls === 1) throw new Error('lost');
      return {};
    });
    await expect(result.current(plate, '', ['r1'])).rejects.toThrow();
    await result.current(plate, '', ['r1']);
    await result.current(plate, '', ['r1']);
    expect(ids()[1]).toBe(ids()[0]);
    expect(ids()[2]).not.toBe(ids()[1]);
    expect(toast.success).toHaveBeenCalledTimes(2);
    expect(track).toHaveBeenCalledTimes(2);
  });

  it('sends one write while the same save is still out', async () => {
    const out = Promise.withResolvers<unknown>();
    const { result, mutateAsync } = setup(() => out.promise);
    const first = result.current(plate, '', ['r1']);
    const second = result.current(plate, '', ['r1']);
    await expect(result.current(plate, 'Tối', ['r1'])).rejects.toBeInstanceOf(
      ManualSaveBusyError
    );
    out.resolve({});
    await Promise.all([first, second]);
    expect(mutateAsync).toHaveBeenCalledTimes(1);
    expect(toast.success).toHaveBeenCalledTimes(1);
  });
});

describe('useManualSubmit — an unconfirmed composer save', () => {
  const rows: ManualMealRow[] = [
    { id: 'r1', query: '', ingredient: rice, grams: '150' },
  ];
  function composer() {
    return {
      current: {
        getManualRows: () => rows,
        getManualName: () => '',
        clear: vi.fn(),
      } as unknown as MealInputHandle,
    };
  }

  it('says the meal is still here, once, and keeps the rows', async () => {
    const inputRef = composer();
    const save = vi.fn<ManualSave>(async () => {
      throw new Error('lost');
    });
    const { result } = renderHook(() =>
      useManualSubmit({ inputRef, save, isSaving: false })
    );
    result.current();
    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith('manualLogging.saveUnconfirmed')
    );
    expect(toast.error).toHaveBeenCalledTimes(1);
    expect(inputRef.current.clear).not.toHaveBeenCalled();
  });

  it('says it did not save when nothing was sent, and keeps the rows', async () => {
    const inputRef = composer();
    const save = vi.fn<ManualSave>(async () => {
      throw new SaveNotSentError(new Error('cancelled'));
    });
    const { result } = renderHook(() =>
      useManualSubmit({ inputRef, save, isSaving: false })
    );
    result.current();
    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith('feedArea.saveError')
    );
    expect(toast.error).toHaveBeenCalledTimes(1);
    expect(inputRef.current.clear).not.toHaveBeenCalled();
  });

  it('stays quiet when the tap only met a save already out', async () => {
    const save = vi.fn<ManualSave>(async () => {
      throw new ManualSaveBusyError();
    });
    const { result } = renderHook(() =>
      useManualSubmit({ inputRef: composer(), save, isSaving: false })
    );
    result.current();
    await waitFor(() => expect(save).toHaveBeenCalled());
    await Promise.resolve();
    expect(toast.error).not.toHaveBeenCalled();
  });
});
