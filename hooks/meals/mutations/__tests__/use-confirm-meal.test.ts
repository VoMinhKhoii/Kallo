// @vitest-environment jsdom
import { QueryClient } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import { createElement } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useConfirmMeal } from '@/hooks/meals/mutations/use-confirm-meal';
import type { LoggingDayData, PersistedMeal } from '@/lib/actions/meals/types';
import { dailyMealsKeys, loggingDayKeys } from '@/lib/domain/meals/query-keys';
import { SharingChoiceContext } from '@/lib/domain/social/shares/sharing-choice';
import {
  DATE,
  DAY_KEY,
  dayData,
  makeParsedMeal,
  makeWrapper,
  savedMealResult,
  USER_ID,
} from './fixtures';

const { mockConfirm } = vi.hoisted(() => ({
  mockConfirm: vi.fn(),
}));

vi.mock('@/lib/actions/meals/confirm-and-save', () => ({
  confirmPendingMealAction: mockConfirm,
}));

vi.mock('sonner', () => ({
  toast: { error: vi.fn(), success: vi.fn() },
}));

function renderConfirm(queryClient: QueryClient) {
  return renderHook(() => useConfirmMeal(USER_ID), {
    wrapper: makeWrapper(queryClient),
  });
}

describe('useConfirmMeal optimistic update', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('inserts the meal into an empty day even when no pending row is cached', async () => {
    const queryClient = new QueryClient();
    queryClient.setQueryData<LoggingDayData>(DAY_KEY, {
      persistedMeals: [],
      pendingConfirmations: [],
      markedComplete: false,
    });
    mockConfirm.mockResolvedValue(savedMealResult({ calories: 450 }));

    const { result } = renderConfirm(queryClient);
    await result.current.mutateAsync({
      analysisId: 'analysis-1',
      mealId: 'meal-1',
      originDate: DATE,
      parsedMeal: makeParsedMeal(),
      rawInput: 'Phở bò',
      loggedAt: '2026-05-29T01:00:00.000Z',
    });

    const meals = dayData(queryClient)?.persistedMeals ?? [];
    expect(meals).toHaveLength(1);
    expect(meals[0]?.id).toBe('meal-1');
    expect(meals[0]?.nutrition.caloriesKcal).toBe(450);
    expect(mockConfirm).toHaveBeenCalledWith({
      analysisId: 'analysis-1',
      mealId: 'meal-1',
    });
  });

  it('reflects quantity edits in the optimistic nutrition totals (pre-reconcile)', async () => {
    const queryClient = new QueryClient();
    queryClient.setQueryData<LoggingDayData>(DAY_KEY, {
      persistedMeals: [],
      pendingConfirmations: [],
      markedComplete: false,
    });
    let resolveConfirm!: (value: ReturnType<typeof savedMealResult>) => void;
    mockConfirm.mockReturnValue(
      new Promise((resolve) => {
        resolveConfirm = resolve;
      })
    );

    const { result } = renderConfirm(queryClient);
    act(() => {
      result.current.mutate({
        analysisId: 'analysis-1',
        mealId: 'meal-1',
        originDate: DATE,
        parsedMeal: makeParsedMeal(),
        rawInput: 'Phở bò',
        loggedAt: '2026-05-29T01:00:00.000Z',
        edits: [{ mealItemOrder: 0, newGrams: 600 }],
      });
    });

    await waitFor(() => {
      const meals = dayData(queryClient)?.persistedMeals ?? [];
      expect(meals[0]?.nutrition.caloriesKcal).toBe(900);
      expect(meals[0]?.nutrition.proteinG).toBe(60);
    });

    await act(async () => {
      resolveConfirm(savedMealResult({ calories: 900, protein: 60 }));
    });
  });

  it('removes the matching pending confirmation while keeping existing meals', async () => {
    const queryClient = new QueryClient();
    const existing = {
      id: 'meal-0',
      rawInput: 'Cơm tấm',
      mealSlot: null,
      confidenceOverall: null,
      loggedAt: '2026-05-29T00:00:00.000Z',
      nutrition: { caloriesKcal: 600 },
      mealItemGroups: [],
    } as unknown as LoggingDayData['persistedMeals'][number];
    queryClient.setQueryData<LoggingDayData>(DAY_KEY, {
      markedComplete: false,
      persistedMeals: [existing],
      pendingConfirmations: [
        {
          id: 'analysis-1',
          rawInput: 'Phở bò',
          loggedAt: '2026-05-29T01:00:00.000Z',
          parsedMeal: makeParsedMeal(),
        } as unknown as LoggingDayData['pendingConfirmations'][number],
      ],
    });
    mockConfirm.mockResolvedValue(savedMealResult());

    const { result } = renderConfirm(queryClient);
    await result.current.mutateAsync({
      analysisId: 'analysis-1',
      mealId: 'meal-1',
      originDate: DATE,
      parsedMeal: makeParsedMeal(),
      rawInput: 'Phở bò',
      loggedAt: '2026-05-29T01:00:00.000Z',
    });

    const day = dayData(queryClient);
    expect(day?.persistedMeals.map((m) => m.id)).toEqual(['meal-0', 'meal-1']);
    expect(day?.pendingConfirmations).toHaveLength(0);
  });

  it('rolls back to the pre-mutation snapshot when the server rejects', async () => {
    const queryClient = new QueryClient();
    const snapshot: LoggingDayData = {
      persistedMeals: [],
      pendingConfirmations: [],
      markedComplete: false,
    };
    queryClient.setQueryData<LoggingDayData>(DAY_KEY, snapshot);
    mockConfirm.mockRejectedValue(new Error('boom'));

    const { result } = renderConfirm(queryClient);
    await expect(
      result.current.mutateAsync({
        analysisId: 'analysis-1',
        mealId: 'meal-1',
        originDate: DATE,
        parsedMeal: makeParsedMeal(),
        rawInput: 'Phở bò',
        loggedAt: '2026-05-29T01:00:00.000Z',
      })
    ).rejects.toThrow('boom');

    expect(dayData(queryClient)?.persistedMeals).toHaveLength(0);
  });

  it('cancels then invalidates the day + daily-meals + meal-dates on settle', async () => {
    const queryClient = new QueryClient();
    queryClient.setQueryData<LoggingDayData>(DAY_KEY, {
      persistedMeals: [],
      pendingConfirmations: [],
      markedComplete: false,
    });
    const cancelSpy = vi.spyOn(queryClient, 'cancelQueries');
    const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries');
    mockConfirm.mockResolvedValue(savedMealResult());

    const { result } = renderConfirm(queryClient);
    await result.current.mutateAsync({
      analysisId: 'analysis-1',
      mealId: 'meal-1',
      originDate: DATE,
      parsedMeal: makeParsedMeal(),
      rawInput: 'Phở bò',
      loggedAt: '2026-05-29T01:00:00.000Z',
    });

    await waitFor(() => {
      const cancelKeys = cancelSpy.mock.calls.map((call) => call[0]?.queryKey);
      const invalidateKeys = invalidateSpy.mock.calls.map(
        (call) => call[0]?.queryKey
      );
      expect(cancelKeys).toContainEqual(dailyMealsKeys.byDate(DATE));
      expect(cancelKeys).toContainEqual(
        loggingDayKeys.byUserDate(USER_ID, DATE)
      );
      expect(invalidateKeys).toContainEqual(dailyMealsKeys.byDate(DATE));
      expect(invalidateKeys).toContainEqual(
        loggingDayKeys.byUserDate(USER_ID, DATE)
      );
      expect(invalidateKeys).toContainEqual(['meal-dates']);
    });
  });

  it('re-asserts the confirmed meal if a stale empty read clobbers the cache mid-save', async () => {
    const queryClient = new QueryClient();
    queryClient.setQueryData<LoggingDayData>(DAY_KEY, {
      persistedMeals: [],
      pendingConfirmations: [],
      markedComplete: false,
    });
    mockConfirm.mockImplementation(async () => {
      queryClient.setQueryData<LoggingDayData>(DAY_KEY, {
        persistedMeals: [],
        pendingConfirmations: [],
        markedComplete: false,
      });
      return savedMealResult();
    });

    const { result } = renderConfirm(queryClient);
    await result.current.mutateAsync({
      analysisId: 'analysis-1',
      mealId: 'meal-1',
      originDate: DATE,
      parsedMeal: makeParsedMeal(),
      rawInput: 'Phở bò',
      loggedAt: '2026-05-29T01:00:00.000Z',
    });

    const meals = dayData(queryClient)?.persistedMeals ?? [];
    expect(meals).toHaveLength(1);
    expect(meals[0]?.id).toBe('meal-1');
  });

  it('falls back to an active refetch when the response omits the saved meal', async () => {
    const queryClient = new QueryClient();
    queryClient.setQueryData<LoggingDayData>(DAY_KEY, {
      persistedMeals: [],
      pendingConfirmations: [],
      markedComplete: false,
    });
    const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries');
    mockConfirm.mockResolvedValue({ mealId: 'meal-1' });

    const { result } = renderConfirm(queryClient);
    await result.current.mutateAsync({
      analysisId: 'analysis-1',
      mealId: 'meal-1',
      originDate: DATE,
      parsedMeal: makeParsedMeal(),
      rawInput: 'Phở bò',
      loggedAt: '2026-05-29T01:00:00.000Z',
    });

    const activeDayInvalidations = invalidateSpy.mock.calls.filter(
      (call) =>
        JSON.stringify(call[0]?.queryKey) ===
          JSON.stringify(loggingDayKeys.byUserDate(USER_ID, DATE)) &&
        call[0]?.refetchType === undefined
    );
    expect(activeDayInvalidations.length).toBeGreaterThan(0);
  });

  it('re-arms the daily-meals heal when a save races a refetch over DEFINED-but-stale data', async () => {
    const queryClient = new QueryClient();
    queryClient.setQueryData<LoggingDayData>(DAY_KEY, {
      persistedMeals: [],
      pendingConfirmations: [],
      markedComplete: false,
    });
    const dailyKey = dailyMealsKeys.byDate(DATE);
    queryClient.setQueryData<PersistedMeal[]>(dailyKey, [
      savedMealResult({ id: 'meal-existing' }).meal,
    ]);
    queryClient
      .fetchQuery({
        queryKey: dailyKey,
        queryFn: () => new Promise<PersistedMeal[]>(() => {}),
      })
      .catch(() => {});
    await waitFor(() =>
      expect(queryClient.getQueryState(dailyKey)?.fetchStatus).toBe('fetching')
    );
    const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries');
    mockConfirm.mockResolvedValue(savedMealResult());

    const { result } = renderConfirm(queryClient);
    await result.current.mutateAsync({
      analysisId: 'analysis-1',
      mealId: 'meal-1',
      originDate: DATE,
      parsedMeal: makeParsedMeal(),
      rawInput: 'Phở bò',
      loggedAt: '2026-05-29T01:00:00.000Z',
    });

    const dailyActiveRearm = invalidateSpy.mock.calls.find(
      (call) =>
        JSON.stringify(call[0]?.queryKey) === JSON.stringify(dailyKey) &&
        call[0]?.refetchType === 'active'
    );
    expect(dailyActiveRearm).toBeDefined();
  });
});

describe('useConfirmMeal and the first-meal sharing choice', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('shows and saves nothing until the sharing choice is recorded', async () => {
    const queryClient = new QueryClient();
    queryClient.setQueryData<LoggingDayData>(DAY_KEY, {
      persistedMeals: [],
      pendingConfirmations: [],
      markedComplete: false,
    });
    mockConfirm.mockResolvedValue(savedMealResult({ calories: 450 }));
    let recordChoice: () => void = () => undefined;
    const gate = {
      ensure: vi.fn(
        () =>
          new Promise<void>((resolve) => {
            recordChoice = resolve;
          })
      ),
    };
    const QueryWrapper = makeWrapper(queryClient);
    const removeDraft = vi.fn();
    const { result } = renderHook(
      () => useConfirmMeal(USER_ID, { removeDraft }),
      {
        wrapper: ({ children }) =>
          createElement(
            SharingChoiceContext.Provider,
            { value: gate },
            createElement(QueryWrapper, null, children)
          ),
      }
    );

    let saved: Promise<unknown> = Promise.resolve();
    act(() => {
      saved = result.current.mutateAsync({
        analysisId: 'analysis-1',
        mealId: 'meal-1',
        originDate: DATE,
        parsedMeal: makeParsedMeal(),
        rawInput: 'Phở bò',
        loggedAt: '2026-05-29T01:00:00.000Z',
      });
    });
    await waitFor(() => expect(gate.ensure).toHaveBeenCalledTimes(1));
    expect(removeDraft).not.toHaveBeenCalled();
    expect(mockConfirm).not.toHaveBeenCalled();
    expect(dayData(queryClient)?.persistedMeals).toEqual([]);

    await act(async () => {
      recordChoice();
      await saved;
    });

    expect(mockConfirm).toHaveBeenCalledTimes(1);
    expect(removeDraft).toHaveBeenCalledWith('analysis-1');
    expect(dayData(queryClient)?.persistedMeals).toHaveLength(1);
  });
});
