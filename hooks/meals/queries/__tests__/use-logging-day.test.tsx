// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { createElement } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useLoggingDay } from '@/hooks/meals/queries/use-logging-day';
import type { LoggingDayData } from '@/lib/actions/meals/types';
import { fetchLoggingDay as loadLoggingDay } from '@/lib/domain/meals/meals-client';
import { mealShareInvitesKeys } from '@/lib/domain/social/query-keys';

vi.mock('@/lib/domain/meals/meals-client', () => ({
  fetchLoggingDay: vi.fn(),
}));

const USER_ID = 'user-1';
const DATE = '2026-04-06';

function emptyDay(overrides: Partial<LoggingDayData> = {}): LoggingDayData {
  return {
    persistedMeals: [],
    pendingConfirmations: [],
    markedComplete: false,
    ...overrides,
  };
}

function renderDay(queryClient: QueryClient) {
  return renderHook(() => useLoggingDay(USER_ID, DATE), {
    wrapper: ({ children }: { children: ReactNode }) =>
      createElement(QueryClientProvider, { client: queryClient }, children),
  });
}

describe('useLoggingDay', () => {
  beforeEach(() => {
    vi.mocked(loadLoggingDay).mockReset();
  });

  it('refreshes the invite inbox when the day load handed an offer back', async () => {
    vi.mocked(loadLoggingDay).mockResolvedValue(
      emptyDay({ releasedInvites: true })
    );
    const queryClient = new QueryClient();
    const invalidate = vi.spyOn(queryClient, 'invalidateQueries');

    const { result } = renderDay(queryClient);
    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(invalidate).toHaveBeenCalledWith({
      queryKey: mealShareInvitesKeys.all,
    });
  });

  it('leaves the inbox alone on an ordinary day load', async () => {
    vi.mocked(loadLoggingDay).mockResolvedValue(emptyDay());
    const queryClient = new QueryClient();
    const invalidate = vi.spyOn(queryClient, 'invalidateQueries');

    const { result } = renderDay(queryClient);
    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(invalidate).not.toHaveBeenCalledWith({
      queryKey: mealShareInvitesKeys.all,
    });
  });

  it('still returns the day it was asked for', async () => {
    vi.mocked(loadLoggingDay).mockResolvedValue(
      emptyDay({ markedComplete: true, releasedInvites: true })
    );
    const queryClient = new QueryClient();

    const { result } = renderDay(queryClient);
    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(result.current.data?.markedComplete).toBe(true);
  });
});
