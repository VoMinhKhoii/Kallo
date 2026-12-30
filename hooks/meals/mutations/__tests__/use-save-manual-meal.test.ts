// @vitest-environment jsdom
import { QueryClient } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import { createElement, type ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useSaveManualMeal } from '@/hooks/meals/mutations/use-save-manual-meal';
import type { LoggingDayData } from '@/lib/actions/meals/types';
import { ApiError } from '@/lib/core/errors/client';
import { completeItems } from '@/lib/domain/logging/manual-logging';
import { loggingDayKeys } from '@/lib/domain/meals/query-keys';
import { SaveNotSentError } from '@/lib/domain/meals/save/manual-save-attempt';
import { SharingChoiceContext } from '@/lib/domain/social/shares/sharing-choice';
import {
  DATE,
  DAY_KEY,
  dayData,
  makeManualRows,
  makeWrapper,
  savedMealResult,
  TZ,
  USER_ID,
} from './fixtures';

const { mockSaveManual, mockFetchMealsByDate, toast } = vi.hoisted(() => ({
  mockSaveManual: vi.fn(),
  mockFetchMealsByDate: vi.fn(),
  toast: { error: vi.fn(), success: vi.fn() },
}));

vi.mock('@/lib/actions/logging/manual-meals', () => ({
  saveManualMealAction: mockSaveManual,
}));

vi.mock('@/lib/domain/meals/meals-client', () => ({
  fetchMealsByDate: mockFetchMealsByDate,
}));

vi.mock('sonner', () => ({ toast }));

function manualVariables() {
  return {
    mealId: 'meal-manual-1',
    originDate: DATE,
    loggedDate: DATE,
    timezoneOffset: TZ,
    items: completeItems(makeManualRows()),
  };
}

function renderSaveManual(queryClient: QueryClient) {
  return renderHook(() => useSaveManualMeal(USER_ID), {
    wrapper: makeWrapper(queryClient),
  });
}

describe('useSaveManualMeal', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockFetchMealsByDate.mockResolvedValue([]);
  });

  it('optimistically inserts the meal with client-computed macros, then reconciles in place', async () => {
    const queryClient = new QueryClient();
    queryClient.setQueryData<LoggingDayData>(DAY_KEY, {
      persistedMeals: [],
      pendingConfirmations: [],
      markedComplete: false,
    });

    let release: (value: unknown) => void = () => {};
    mockSaveManual.mockImplementation(
      () => new Promise((resolve) => (release = resolve))
    );

    const { result } = renderSaveManual(queryClient);
    let mutation: Promise<unknown> = Promise.resolve();
    act(() => {
      mutation = result.current.mutateAsync(manualVariables());
    });

    await waitFor(() => {
      expect(dayData(queryClient)?.persistedMeals).toHaveLength(1);
    });
    const optimistic = dayData(queryClient)?.persistedMeals[0];
    expect(optimistic?.id).toBe('meal-manual-1');
    expect(optimistic?.nutrition.caloriesKcal).toBeCloseTo(195);
    expect(optimistic?.rawInput).toBe('cơm nhà nấu');
    expect(optimistic?.entryMode).toBe('precise');

    release(savedMealResult({ id: 'meal-manual-1', calories: 196 }));
    await mutation;

    const meals = dayData(queryClient)?.persistedMeals ?? [];
    expect(meals).toHaveLength(1);
    expect(meals[0]?.nutrition.caloriesKcal).toBe(196);

    expect(mockSaveManual).toHaveBeenCalledWith({
      mealId: 'meal-manual-1',
      items: [
        { foodCompositionId: 'fct-rice', grams: 150, label: 'cơm nhà nấu' },
      ],
      mealSlot: undefined,
      loggedDate: DATE,
      timezoneOffset: TZ,
    });
  });

  it('rolls back the optimistic insert when the server rejects', async () => {
    const queryClient = new QueryClient();
    queryClient.setQueryData<LoggingDayData>(DAY_KEY, {
      persistedMeals: [],
      pendingConfirmations: [],
      markedComplete: false,
    });
    mockSaveManual.mockRejectedValue(new Error('boom'));

    const { result } = renderSaveManual(queryClient);
    await expect(result.current.mutateAsync(manualVariables())).rejects.toThrow(
      'boom'
    );

    expect(dayData(queryClient)?.persistedMeals).toHaveLength(0);
  });

  it('leaves pending confirmations untouched (manual saves have none)', async () => {
    const queryClient = new QueryClient();
    queryClient.setQueryData<LoggingDayData>(DAY_KEY, {
      markedComplete: false,
      persistedMeals: [],
      pendingConfirmations: [
        {
          id: 'pending-other',
          rawInput: 'bún chả',
          loggedAt: '2026-05-29T02:00:00.000Z',
        },
      ],
    });
    mockSaveManual.mockResolvedValue(savedMealResult({ id: 'meal-manual-1' }));

    const { result } = renderSaveManual(queryClient);
    await result.current.mutateAsync(manualVariables());

    expect(dayData(queryClient)?.pendingConfirmations).toHaveLength(1);
    expect(dayData(queryClient)?.persistedMeals).toHaveLength(1);
  });

  it('marks day queries stale without an eager refetch on success', async () => {
    const queryClient = new QueryClient();
    queryClient.setQueryData<LoggingDayData>(DAY_KEY, {
      persistedMeals: [],
      pendingConfirmations: [],
      markedComplete: false,
    });
    const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries');
    mockSaveManual.mockResolvedValue(savedMealResult({ id: 'meal-manual-1' }));

    const { result } = renderSaveManual(queryClient);
    await result.current.mutateAsync(manualVariables());

    const dayInvalidation = invalidateSpy.mock.calls.find(
      (call) =>
        JSON.stringify(call[0]?.queryKey) ===
        JSON.stringify(loggingDayKeys.byUserDate(USER_ID, DATE))
    );
    expect(dayInvalidation?.[0]?.refetchType).toBe('none');
    const mealDatesInvalidation = invalidateSpy.mock.calls.find(
      (call) => JSON.stringify(call[0]?.queryKey) === '["meal-dates"]'
    );
    expect(mealDatesInvalidation).toBeDefined();
    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: ['dashboard', 'heatmapData'],
    });
  });
});

const MEAL_ID = 'meal-manual-1';

function setup() {
  const queryClient = new QueryClient();
  queryClient.setQueryData<LoggingDayData>(DAY_KEY, {
    persistedMeals: [],
    pendingConfirmations: [],
    markedComplete: false,
  });
  const invalidate = vi.spyOn(queryClient, 'invalidateQueries');
  const { result } = renderHook(() => useSaveManualMeal(USER_ID), {
    wrapper: makeWrapper(queryClient),
  });
  return { queryClient, invalidate, result };
}

function mealDatesInvalidations(calls: unknown[][]) {
  return calls.filter(
    (call) =>
      JSON.stringify((call[0] as { queryKey?: unknown })?.queryKey) ===
      '["meal-dates"]'
  ).length;
}

describe('useSaveManualMeal — a lost response', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('recovers when a fresh read of the day holds this exact meal id', async () => {
    const authoritative = savedMealResult({ id: MEAL_ID, calories: 197 }).meal;
    mockSaveManual.mockRejectedValue(new TypeError('Failed to fetch'));
    mockFetchMealsByDate.mockResolvedValue([
      savedMealResult({ id: 'someone-else' }).meal,
      authoritative,
    ]);
    const { queryClient, invalidate, result } = setup();

    await expect(
      result.current.mutateAsync(manualVariables())
    ).resolves.toEqual({
      mealId: MEAL_ID,
      meal: authoritative,
    });

    expect(mockFetchMealsByDate).toHaveBeenCalledWith(
      { date: DATE, timezoneOffset: TZ },
      expect.objectContaining({ cache: 'no-store' })
    );
    const meals = dayData(queryClient)?.persistedMeals ?? [];
    expect(meals).toHaveLength(1);
    expect(meals[0]?.nutrition.caloriesKcal).toBe(197);
    expect(mealDatesInvalidations(invalidate.mock.calls)).toBe(1);
    expect(toast.error).not.toHaveBeenCalled();
  });

  it('treats a 409 as a failure when the day does not hold the meal', async () => {
    const conflict = new ApiError('CONFLICT', 409, false);
    mockSaveManual.mockRejectedValue(conflict);
    mockFetchMealsByDate.mockResolvedValue([
      savedMealResult({ id: 'meal-other' }).meal,
    ]);
    const { queryClient, result } = setup();

    await expect(result.current.mutateAsync(manualVariables())).rejects.toBe(
      conflict
    );

    expect(dayData(queryClient)?.persistedMeals).toHaveLength(0);
    expect(toast.error).not.toHaveBeenCalled();
  });

  it('keeps the write failure when the check itself fails', async () => {
    const offline = new TypeError('Failed to fetch');
    mockSaveManual.mockRejectedValue(offline);
    mockFetchMealsByDate.mockRejectedValue(new TypeError('Failed to fetch'));
    const { queryClient, result } = setup();

    await expect(result.current.mutateAsync(manualVariables())).rejects.toBe(
      offline
    );

    expect(mockSaveManual).toHaveBeenCalledTimes(1);
    expect(dayData(queryClient)?.persistedMeals).toHaveLength(0);
  });

  it('never reads the day after a write that answered', async () => {
    mockSaveManual.mockResolvedValue(savedMealResult({ id: MEAL_ID }));
    const { result } = setup();

    await result.current.mutateAsync(manualVariables());

    expect(mockFetchMealsByDate).not.toHaveBeenCalled();
    expect(result.current.userId).toBe(USER_ID);
  });
});

describe('useSaveManualMeal and the first-meal sharing choice', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockFetchMealsByDate.mockResolvedValue([]);
  });

  function renderGated(ensure: () => Promise<void>) {
    const queryClient = new QueryClient();
    queryClient.setQueryData<LoggingDayData>(DAY_KEY, {
      persistedMeals: [],
      pendingConfirmations: [],
      markedComplete: false,
    });
    const QueryWrapper = makeWrapper(queryClient);
    const { result } = renderHook(() => useSaveManualMeal(USER_ID), {
      wrapper: ({ children }: { children: ReactNode }) =>
        createElement(
          SharingChoiceContext.Provider,
          { value: { ensure } },
          createElement(QueryWrapper, null, children)
        ),
    });
    return { queryClient, result };
  }

  it('shows and sends nothing until the choice is recorded', async () => {
    const choice = Promise.withResolvers<void>();
    const ensure = vi.fn(() => choice.promise);
    mockSaveManual.mockResolvedValue(savedMealResult({ id: MEAL_ID }));
    const { queryClient, result } = renderGated(ensure);

    let saved: Promise<unknown> = Promise.resolve();
    act(() => {
      saved = result.current.mutateAsync(manualVariables());
    });
    await waitFor(() => expect(ensure).toHaveBeenCalledTimes(1));
    expect(mockSaveManual).not.toHaveBeenCalled();
    expect(dayData(queryClient)?.persistedMeals).toEqual([]);

    await act(async () => {
      choice.resolve();
      await saved;
    });
    expect(mockSaveManual).toHaveBeenCalledTimes(1);
    expect(dayData(queryClient)?.persistedMeals).toHaveLength(1);
  });

  it('fails as not sent when the choice is abandoned', async () => {
    const { queryClient, result } = renderGated(() =>
      Promise.reject(new Error('cancelled'))
    );

    await expect(
      result.current.mutateAsync(manualVariables())
    ).rejects.toBeInstanceOf(SaveNotSentError);

    expect(mockSaveManual).not.toHaveBeenCalled();
    expect(mockFetchMealsByDate).not.toHaveBeenCalled();
    expect(dayData(queryClient)?.persistedMeals).toEqual([]);
  });
});
