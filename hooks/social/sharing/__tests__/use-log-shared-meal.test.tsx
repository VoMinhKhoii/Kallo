// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { toast } from 'sonner';
import { afterEach, describe, expect, it, vi } from 'vitest';

const { mockLogSharedMeal, mockShareMealWithFriends, locale } = vi.hoisted(
  () => ({
    mockLogSharedMeal: vi.fn(),
    mockShareMealWithFriends: vi.fn(),
    locale: vi.fn(() => 'en'),
  })
);

vi.mock('next-intl', () => ({
  useLocale: locale,
  useTranslations: () => (key: string, values?: { date: string }) =>
    values?.date ?? key,
}));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock('@/lib/domain/social/circle-client', () => ({
  logSharedMeal: mockLogSharedMeal,
  shareMealWithFriends: mockShareMealWithFriends,
}));

import { useLogSharedMeal } from '@/hooks/social/sharing/use-log-shared-meal';

import { useShareMealWithFriends } from '@/hooks/social/sharing/use-share-meal-with-friends';

it.each(['copy', 'split'] as const)(
  'refreshes the calendar only when %s changes the sender’s portion',
  async (mode) => {
    const client = new QueryClient();
    const key = ['dashboard', 'heatmapData', '90d'];
    client.setQueryData(key, { cells: [] });
    mockShareMealWithFriends.mockResolvedValueOnce({
      meal: mode === 'split' ? { id: 'meal' } : null,
    });
    const { result } = renderHook(() => useShareMealWithFriends(), {
      wrapper: ({ children }: { children: ReactNode }) => (
        <QueryClientProvider client={client}>{children}</QueryClientProvider>
      ),
    });
    await act(async () => {
      await result.current.mutateAsync({
        mealId: 'meal',
        friendUserIds: ['friend'],
        mode,
      });
    });
    expect(client.getQueryState(key)?.isInvalidated).toBe(mode === 'split');
  }
);

describe('useLogSharedMeal', () => {
  afterEach(() => {
    vi.clearAllMocks();
    vi.useRealTimers();
  });

  it.each([
    ['en', 2026, 17, 'logSuccess'],
    ['en', 2026, 14, 'Dec 14'],
    ['en', 2025, 14, 'Dec 14, 2025'],
    ['vi', 2026, 14, '14/12'],
  ] as const)(
    'uses the saved local day for %s %i Dec %i',
    async (language, year, day, expected) => {
      vi.useFakeTimers({ toFake: ['Date'] });
      vi.setSystemTime(new Date(2026, 11, 17, 12));
      locale.mockReturnValue(language);
      const loggedAt = new Date(year, 11, day, 0, 5).toISOString();
      mockLogSharedMeal.mockResolvedValueOnce({ meal: { loggedAt } });
      const client = new QueryClient();
      const wrapper = ({ children }: { children: ReactNode }) => (
        <QueryClientProvider client={client}>{children}</QueryClientProvider>
      );
      const { result } = renderHook(() => useLogSharedMeal(), { wrapper });
      await act(async () => {
        await result.current.mutateAsync({ shareId: 'share-1', factor: 1 });
      });
      expect(toast.success).toHaveBeenCalledExactlyOnceWith(expected);
    }
  );

  it('cancels then invalidates BOTH the logging-day and daily-meals caches on success', async () => {
    mockLogSharedMeal.mockResolvedValueOnce({
      meal: { loggedAt: new Date().toISOString() },
    });
    const client = new QueryClient({
      defaultOptions: { mutations: { retry: false } },
    });
    const order: string[] = [];
    const cancelQueries = vi
      .spyOn(client, 'cancelQueries')
      .mockImplementation((filters?: { queryKey?: unknown }) => {
        order.push(`cancel:${JSON.stringify(filters?.queryKey)}`);
        return Promise.resolve();
      });
    const invalidateQueries = vi
      .spyOn(client, 'invalidateQueries')
      .mockImplementation((filters?: { queryKey?: unknown }) => {
        order.push(`invalidate:${JSON.stringify(filters?.queryKey)}`);
        return Promise.resolve();
      });
    const wrapper = ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    );
    const { result } = renderHook(() => useLogSharedMeal(), { wrapper });

    await act(async () => {
      await result.current.mutateAsync({ shareId: 'share-1', factor: 1 });
    });

    expect(cancelQueries).toHaveBeenCalledWith({ queryKey: ['logging-day'] });
    expect(cancelQueries).toHaveBeenCalledWith({ queryKey: ['daily-meals'] });
    expect(invalidateQueries).toHaveBeenCalledWith({
      queryKey: ['logging-day'],
    });
    expect(invalidateQueries).toHaveBeenCalledWith({
      queryKey: ['daily-meals'],
    });

    const lastCancel = order.reduce(
      (last, entry, i) => (entry.startsWith('cancel') ? i : last),
      -1
    );
    const firstInvalidate = order.findIndex((entry) =>
      entry.startsWith('invalidate')
    );
    expect(lastCancel).toBeGreaterThanOrEqual(0);
    expect(lastCancel).toBeLessThan(firstInvalidate);
  });
});
