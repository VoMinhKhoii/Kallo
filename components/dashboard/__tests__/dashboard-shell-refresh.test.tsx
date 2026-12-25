// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DashboardShell } from '@/components/dashboard/dashboard-shell';
import { ApiError } from '@/lib/core/errors/client';
import type { DashboardProfile } from '@/lib/core/types/dashboard';
import { dailyMealsKeys } from '@/lib/domain/meals/query-keys';

const TODAY = '2026-12-15';

const { fetchMealsByDate, fetchWeightSummary, toastError } = vi.hoisted(() => ({
  fetchMealsByDate: vi.fn(),
  fetchWeightSummary: vi.fn(),
  toastError: vi.fn(),
}));

vi.mock('@/lib/domain/meals/meals-client', () => ({ fetchMealsByDate }));
vi.mock('@/lib/domain/dashboard/dashboard-client', () => ({
  fetchWeightSummary,
  fetchCalorieAdherenceHeatmap: vi.fn(),
}));
vi.mock('sonner', () => ({ toast: { error: toastError } }));
vi.mock('next-intl', () => ({
  useLocale: () => 'en',
  useTranslations: () => (key: string) => key,
}));
vi.mock('@/components/billing/premium-guard-provider', () => ({
  usePremiumGuard: () => ({ openPaywall: vi.fn() }),
}));
vi.mock('@/components/privacy/ai-consent-provider', () => ({
  useAiConsent: () => ({ gate: {} }),
}));
vi.mock('@/hooks/dashboard/use-dashboard-date-refresh', () => ({
  useDashboardDateRefresh: () => TODAY,
}));
vi.mock('@/hooks/dashboard/use-dashboard-meal-log', () => ({
  useDashboardMealLog: () => ({
    submit: vi.fn(),
    streaming: { isActive: false },
    restoredDraft: null,
  }),
}));
vi.mock('@/hooks/dashboard/use-dashboard-measurements', () => ({
  useDashboardMeasurements: () => ({
    progressContainerRef: { current: null },
    heatmapContainerRef: { current: null },
    heatmapSize: null,
    hasMeasuredProgress: true,
    hasMeasuredHeatmap: false,
  }),
}));
vi.mock('@/components/dashboard/today/meal-trigger', () => ({
  InlineMealTrigger: () => null,
}));
vi.mock('@/components/dashboard/today/today-dock', () => ({
  TodayDock: ({ meals }: { meals: unknown[] }) => (
    <div data-testid="today-dock">{meals.length}</div>
  ),
}));
vi.mock('@/components/dashboard/progress/progress-story', () => ({
  ProgressStory: ({ weightSummary }: { weightSummary?: unknown }) => (
    <div data-testid="progress-story">
      {weightSummary ? 'weights' : 'waiting'}
    </div>
  ),
}));
vi.mock('@/components/dashboard/consistency-body', () => ({
  ConsistencyBody: () => null,
}));

const profile = {
  userId: 'user-1',
  calorieTarget: 2000,
  proteinTargetG: 150,
  carbsTargetG: 200,
  fatTargetG: 60,
  goal: 'maintain',
} as unknown as DashboardProfile;

const meal = {
  id: 'meal-1',
  loggedAt: '2026-12-15T08:00:00Z',
  nutrition: { caloriesKcal: 400, proteinG: 20, carbohydrateG: 40, fatG: 10 },
};

function renderShell() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: 0 } },
  });
  render(
    <QueryClientProvider client={client}>
      <DashboardShell profile={profile} />
    </QueryClientProvider>
  );
  return client;
}

const refetchAll = (client: QueryClient) =>
  act(async () => {
    await client.refetchQueries();
  });

beforeEach(() => {
  vi.clearAllMocks();
  fetchMealsByDate.mockResolvedValue([meal]);
  fetchWeightSummary.mockResolvedValue({ entries: [] });
});

describe('DashboardShell after a failed refresh', () => {
  it('keeps today and progress as they were, with no alert or toast', async () => {
    const client = renderShell();
    await screen.findByTestId('today-dock');
    await screen.findByText('weights');

    fetchMealsByDate.mockRejectedValue(new Error('offline'));
    fetchWeightSummary.mockRejectedValue(new Error('offline'));
    await refetchAll(client);
    await waitFor(() => {
      expect(client.getQueryState(dailyMealsKeys.byDate(TODAY))?.status).toBe(
        'error'
      );
      expect(client.getQueryState(['weight-summary', '30d'])?.status).toBe(
        'error'
      );
    });

    expect(screen.getByTestId('today-dock')).toHaveTextContent('1');
    expect(screen.getByText('weights')).toBeInTheDocument();
    expect(screen.queryByText('sectionErrorTitle')).toBeNull();
    expect(screen.queryByRole('button', { name: 'retry' })).toBeNull();
    expect(toastError).not.toHaveBeenCalled();
  });

  it('drops today once access is lost', async () => {
    const client = renderShell();
    await screen.findByTestId('today-dock');

    fetchMealsByDate.mockRejectedValue(
      new ApiError('UNAUTHORIZED', 401, false)
    );
    await refetchAll(client);

    expect(await screen.findByText('todayLoadError')).toBeInTheDocument();
    expect(screen.queryByTestId('today-dock')).toBeNull();
  });
});

describe('DashboardShell when today never loaded', () => {
  it('keeps the illustrated error and a busy retry until the day answers', async () => {
    fetchMealsByDate.mockRejectedValue(new Error('offline'));
    renderShell();
    const retry = (await screen.findAllByRole('button', { name: 'retry' }))[0];
    expect(screen.getByText('todayLoadError')).toBeInTheDocument();

    let answer: (meals: unknown[]) => void = () => {};
    fetchMealsByDate.mockReturnValue(
      new Promise((resolve) => {
        answer = resolve;
      })
    );
    fireEvent.click(retry);

    await waitFor(() => expect(retry).toHaveAttribute('aria-busy', 'true'));
    expect(retry).toBeDisabled();
    expect(screen.getByText('todayLoadError')).toBeInTheDocument();
    expect(screen.queryByText('todayLoading')).toBeNull();

    await act(async () => answer([meal]));
    expect(await screen.findByTestId('today-dock')).toHaveTextContent('1');
  });
});
