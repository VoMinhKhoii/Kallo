// @vitest-environment jsdom
import { QueryClient } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react';
import { act } from 'react';
import { toast } from 'sonner';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useUpdateMeal } from '@/hooks/meals/mutations/use-update-meal';
import { updateMealAction } from '@/lib/actions/meals/mutate-meal';
import { DATE, makeWrapper, savedMealResult, USER_ID } from './fixtures';

vi.mock('@/lib/actions/meals/mutate-meal', () => ({
  updateMealAction: vi.fn(),
}));

vi.mock('sonner', () => ({
  toast: { error: vi.fn(), success: vi.fn() },
}));

function confirmedEdit() {
  const response = savedMealResult();
  const nutrition = response.meal.nutrition;
  response.meal.mealItemGroups.push({
    name: 'Phở bò',
    order: 0,
    nutrition,
    ingredients: [
      {
        id: 'row-1',
        ingredientName: 'phở',
        foodCompositionId: null,
        estimatedGrams: 150,
        userFacingUnit: 'g',
        cookingMethod: null,
        matchConfidence: null,
        nutrition,
      },
    ],
  });
  return response;
}

describe('useUpdateMeal', () => {
  beforeEach(() => {
    vi.mocked(updateMealAction).mockReset();
  });

  it('invalidates meal-dates on settle so the sidebar total is not left stale', async () => {
    vi.mocked(updateMealAction).mockResolvedValue(confirmedEdit());
    const queryClient = new QueryClient();
    const invalidate = vi.spyOn(queryClient, 'invalidateQueries');

    const { result } = renderHook(() => useUpdateMeal(USER_ID, DATE), {
      wrapper: makeWrapper(queryClient),
    });

    await act(async () => {
      result.current.mutate({
        mealId: 'meal-1',
        edits: [{ id: 'row-1', newGrams: 150 }],
        removeIds: [],
      });
    });

    await waitFor(() => {
      const keys = invalidate.mock.calls.map((call) =>
        JSON.stringify(call[0]?.queryKey)
      );
      expect(keys).toContain(JSON.stringify(['meal-dates']));
      expect(keys).toContain(JSON.stringify(['dashboard', 'heatmapData']));
      expect(result.current.isSuccess).toBe(true);
    });
  });

  it('leaves a lost or mismatched response to the editor without an error toast', async () => {
    const client = new QueryClient();
    const { result } = renderHook(() => useUpdateMeal(USER_ID, DATE), {
      wrapper: makeWrapper(client),
    });
    const request = {
      mealId: 'meal-1',
      edits: [{ id: 'row-1', newGrams: 150 }],
    };
    const update = vi.mocked(updateMealAction);
    update
      .mockRejectedValueOnce(new TypeError('Failed to fetch'))
      .mockResolvedValue(confirmedEdit());
    await act(async () => {
      await expect(result.current.mutateAsync(request)).rejects.toThrow(
        'Failed to fetch'
      );
      await expect(
        result.current.mutateAsync({ ...request, mealId: 'another' })
      ).rejects.toThrow('not confirmed');
      await expect(
        result.current.mutateAsync({
          ...request,
          edits: [{ id: 'row-1', newGrams: 200 }],
        })
      ).rejects.toThrow('not confirmed');
      await expect(
        result.current.mutateAsync({ mealId: 'meal-1', removeIds: ['row-1'] })
      ).rejects.toThrow('not confirmed');
    });
    expect(toast.error).not.toHaveBeenCalled();
  });
});
