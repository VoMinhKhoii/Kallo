// @vitest-environment jsdom
import { act, renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useFeedDay } from '@/hooks/meals/feed/use-feed-day';
import { ApiError } from '@/lib/core/errors/client';
import type { LoggingProfile } from '@/lib/domain/logging/types';

const meal = (
  loggedAt: string,
  caloriesKcal: number | null,
  fatG: number | null
) => ({
  loggedAt,
  nutrition: { caloriesKcal, proteinG: 10.4, carbohydrateG: 20.4, fatG },
});

const day = {
  persistedMeals: [
    meal('2026-12-13T08:00:00Z', 300.4, 8.4),
    meal('2026-12-13T12:00:00Z', 300.4, 8.4),
    meal('2026-12-13T18:00:00Z', 300.4, null),
  ],
  pendingConfirmations: [],
  markedComplete: false,
};

const { query } = vi.hoisted(() => ({
  query: {
    current: {} as Record<string, unknown>,
  },
}));

vi.mock('@/hooks/meals/queries/use-logging-day', () => ({
  useLoggingDay: () => query.current,
}));

beforeEach(() => {
  query.current = {
    data: day,
    error: null,
    errorUpdateCount: 0,
    isError: false,
    isFetching: false,
    isLoading: false,
    isPaused: false,
    refetch: vi.fn(),
  };
});

const renderDay = (selectedDate = '2026-12-13') =>
  renderHook(
    ({ date }) =>
      useFeedDay({
        profile: { userId: 'u' } as LoggingProfile,
        selectedDate: date,
        isDateNavigationPending: false,
      }),
    { initialProps: { date: selectedDate } }
  );

describe('useFeedDay', () => {
  it('totals the day as the sum of the rounded figures each meal card shows', () => {
    const { result } = renderHook(() =>
      useFeedDay({
        profile: { userId: 'u' } as LoggingProfile,
        selectedDate: '2026-12-13',
        isDateNavigationPending: false,
      })
    );
    expect(result.current.dailyTotals).toEqual({
      calories: 900,
      protein: 30,
      carbs: 60,
      fat: 16,
    });
    expect(result.current.incompleteTotals.fat).toBe(true);
  });

  it('leaves a meal held for Undo out of the list and the totals', () => {
    query.current = {
      ...query.current,
      data: {
        ...day,
        persistedMeals: day.persistedMeals.map((m, i) => ({
          ...m,
          id: `m${i}`,
        })),
      },
    };
    const { result } = renderHook(() =>
      useFeedDay({
        profile: { userId: 'u' } as LoggingProfile,
        selectedDate: '2026-12-13',
        isDateNavigationPending: false,
        hiddenMealIds: new Set(['m1']),
      })
    );
    expect(result.current.orderedPersistedMeals.map((m) => m.id)).toEqual([
      'm0',
      'm2',
    ]);
    expect(result.current.dailyTotals.calories).toBe(600);
  });

  describe('a failed fetch', () => {
    const failed = (overrides: Record<string, unknown>) => {
      query.current = {
        data: undefined,
        error: new Error('offline'),
        errorUpdateCount: 1,
        isError: true,
        isFetching: false,
        isLoading: false,
        isPaused: false,
        refetch: vi.fn(),
        ...overrides,
      };
    };

    it('keeps a cached day silently, totals included', () => {
      failed({ data: day });
      const { result } = renderDay();

      expect(result.current.isDayError).toBe(false);
      expect(result.current.isDayRetrying).toBe(false);
      expect(result.current.persistedMeals).toHaveLength(3);
      expect(result.current.dailyTotals.calories).toBe(900);
    });

    it.each([401, 403])(
      'drops a cached day once access is lost (%i)',
      (status) => {
        failed({ data: day, error: new ApiError('FORBIDDEN', status, false) });
        const { result } = renderDay();

        expect(result.current.isDayError).toBe(true);
        expect(result.current.persistedMeals).toEqual([]);
        expect(result.current.pendingConfirmations).toEqual([]);
        expect(result.current.dailyTotals.calories).toBe(0);
      }
    );

    it('stays a busy failed day while a retry with nothing cached runs', () => {
      failed({
        isError: false,
        error: null,
        isFetching: true,
        isLoading: true,
      });
      const { result } = renderDay();

      expect(result.current.isDayLoading).toBe(false);
      expect(result.current.isDayError).toBe(true);
      expect(result.current.isDayRetrying).toBe(true);
    });

    it('treats a first fetch that never failed as loading', () => {
      failed({
        errorUpdateCount: 0,
        isError: false,
        error: null,
        isFetching: true,
        isLoading: true,
      });
      const { result } = renderDay();

      expect(result.current.isDayLoading).toBe(true);
      expect(result.current.isDayError).toBe(false);
    });

    it.each([
      ['first load', 0],
      ['retry', 1],
    ])(
      'reads a %s paused offline as a failed day, not an empty one',
      (_label, errorUpdateCount) => {
        failed({
          errorUpdateCount,
          isError: false,
          error: null,
          isPaused: true,
        });
        const { result } = renderDay();

        expect(result.current.isDayLoading).toBe(false);
        expect(result.current.isDayError).toBe(true);
        expect(result.current.isDayRetrying).toBe(false);
      }
    );

    it('keeps a cached day while its refresh is paused offline', () => {
      failed({ data: day, isError: false, error: null, isPaused: true });
      const { result } = renderDay();

      expect(result.current.isDayError).toBe(false);
      expect(result.current.persistedMeals).toHaveLength(3);
    });

    it('spins only the paused day whose retry was pressed', async () => {
      const retry = Promise.withResolvers<void>();
      failed({
        isError: false,
        error: null,
        isPaused: true,
        refetch: vi.fn(() => retry.promise),
      });
      const { result, rerender } = renderDay();

      act(() => {
        void result.current.retryLoggingDay();
      });
      expect(result.current.isDayRetrying).toBe(true);
      rerender({ date: '2026-12-12' });
      expect(result.current.isDayRetrying).toBe(false);
      rerender({ date: '2026-12-13' });

      await act(async () => retry.resolve());
      await waitFor(() => expect(result.current.isDayRetrying).toBe(false));
    });

    it('retries without cancelling a fetch already running', async () => {
      failed({});
      const { result } = renderDay();

      await act(async () => {
        await result.current.retryLoggingDay();
      });

      expect(query.current.refetch).toHaveBeenCalledWith({
        cancelRefetch: false,
      });
    });
  });
});
