// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
import { LoggingShell } from '../logging-shell';

const mocks = vi.hoisted(() => ({ read: vi.fn() }));

vi.mock('@/components/logging/feed/feed-area', () => ({
  FeedArea: () => null,
}));
vi.mock('@/components/billing/premium-guard-provider', () => ({
  usePremiumGuard: () => ({ openPaywall: vi.fn() }),
}));
vi.mock('@/lib/domain/meals/meals-client', () => ({
  fetchMealDateSummaries: mocks.read,
  fetchLoggingDay: async () => ({
    persistedMeals: [],
    pendingConfirmations: [],
  }),
}));
vi.mock('@/hooks/meals/queries/use-prefetch-dates', () => ({
  usePrefetchDates: vi.fn(),
}));
vi.mock('next/navigation', () => ({
  useSearchParams: () => new URLSearchParams(),
}));

it.each([0, 1])(
  'retries meal dates from calendar surface %i, busy on both',
  async (surface) => {
    const user = userEvent.setup();
    mocks.read.mockReset().mockRejectedValueOnce(new Error('offline'));
    const client = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    render(
      <QueryClientProvider client={client}>
        <LoggingShell
          profile={{
            userId: 'u1',
            goal: 'cutting',
            aggression: 0.5,
            calorieTarget: 2000,
            proteinTargetG: 150,
            carbsTargetG: 200,
            fatTargetG: 65,
          }}
          initialDate="2026-05-03"
        />
      </QueryClientProvider>
    );
    await waitFor(() =>
      expect(screen.getAllByText('failedToLoadDates')).toHaveLength(2)
    );
    expect(screen.queryByText('noPreviousMeals')).not.toBeInTheDocument();

    const answer = Promise.withResolvers<{ date: string; kcal: number }[]>();
    mocks.read.mockReturnValueOnce(answer.promise);
    await user.click(screen.getAllByRole('button', { name: 'retry' })[surface]);

    for (const retry of screen.getAllByRole('button', { name: 'retry' })) {
      expect(retry).toHaveAttribute('aria-busy', 'true');
      await user.click(retry);
    }
    expect(screen.getAllByText('failedToLoadDates')).toHaveLength(2);
    expect(screen.getByLabelText('selectDate')).toBeEnabled();
    expect(mocks.read).toHaveBeenCalledTimes(2);

    await act(async () => answer.resolve([{ date: '2026-05-03', kcal: 900 }]));
    await waitFor(() =>
      expect(screen.queryByText('failedToLoadDates')).not.toBeInTheDocument()
    );
    expect(
      within(screen.getByRole('navigation')).queryByText('noPreviousMeals')
    ).not.toBeInTheDocument();
  }
);
