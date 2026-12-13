// @vitest-environment jsdom
import { renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { useFeedDay } from '@/hooks/meals/feed/use-feed-day';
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

vi.mock('@/hooks/meals/queries/use-logging-day', () => ({
  useLoggingDay: () => ({
    data: day,
    isError: false,
    isFetching: false,
    isLoading: false,
    refetch: vi.fn(),
  }),
}));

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
});
