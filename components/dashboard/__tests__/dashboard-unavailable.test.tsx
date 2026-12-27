// @vitest-environment jsdom
import {
  onlineManager,
  QueryClient,
  QueryClientProvider,
} from '@tanstack/react-query';
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { DashboardShell } from '@/components/dashboard/dashboard-shell';
import type { DashboardProfile } from '@/lib/core/types/dashboard';

const mocks = vi.hoisted(() => ({
  meals: vi.fn(),
  weight: vi.fn(),
  heatmap: vi.fn(),
}));

vi.mock('@/lib/domain/meals/meals-client', () => ({
  fetchMealsByDate: mocks.meals,
}));
vi.mock('@/lib/domain/dashboard/dashboard-client', () => ({
  fetchWeightSummary: mocks.weight,
  fetchCalorieAdherenceHeatmap: mocks.heatmap,
}));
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
  useDashboardDateRefresh: () => '2026-12-15',
}));
vi.mock('@/hooks/dashboard/use-dashboard-meal-log', () => ({
  useDashboardMealLog: () => ({
    submit: vi.fn(),
    streaming: { isActive: false },
    restoredDraft: null,
  }),
}));
vi.mock('@/components/dashboard/today/meal-trigger', () => ({
  InlineMealTrigger: () => <input aria-label="meal" />,
}));
vi.mock('@/components/dashboard/today/today-dock', () => ({
  TodayDock: () => <p>today ready</p>,
}));
vi.mock('@/components/dashboard/progress/progress-story', () => ({
  ProgressStory: ({ weightSummary }: { weightSummary?: unknown }) => (
    <p>{weightSummary ? 'weight ready' : 'weight waiting'}</p>
  ),
}));
vi.mock('@/components/dashboard/progress/adherence-heatmap', () => ({
  AdherenceHeatmap: () => <p>heatmap ready</p>,
}));

const observed = new Set<Element>();
class MeasuringObserver {
  private nodes: Element[] = [];
  constructor(private readonly callback: ResizeObserverCallback) {}
  observe(node: Element) {
    this.nodes.push(node);
    observed.add(node);
    this.callback(
      [
        { target: node, contentRect: { width: 360, height: 200 } },
      ] as unknown as ResizeObserverEntry[],
      this as unknown as ResizeObserver
    );
  }
  unobserve() {}
  disconnect() {
    for (const node of this.nodes) observed.delete(node);
  }
}

const profile = {
  userId: 'user-1',
  calorieTarget: 2000,
  proteinTargetG: 150,
  carbsTargetG: 200,
  fatTargetG: 60,
  goal: 'maintaining',
} as DashboardProfile;

const reads = [mocks.meals, mocks.weight, mocks.heatmap];

function renderShell() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  render(
    <QueryClientProvider client={client}>
      <DashboardShell profile={profile} />
    </QueryClientProvider>
  );
}

beforeEach(() => {
  vi.resetAllMocks();
  observed.clear();
  vi.stubGlobal('ResizeObserver', MeasuringObserver);
  for (const read of reads) read.mockRejectedValue(new Error('down'));
});
afterEach(() => {
  onlineManager.setOnline(true);
  vi.unstubAllGlobals();
});

it('shows one page failure and reads every section again once', async () => {
  renderShell();
  expect(await screen.findByText('pageErrorTitle')).toBeInTheDocument();
  expect(screen.getAllByRole('alert')).toHaveLength(1);
  expect(screen.queryByText('sectionErrorTitle')).toBeNull();
  expect(screen.getByLabelText('meal')).toBeInTheDocument();

  const answers = reads.map((read) => {
    const answer = Promise.withResolvers<unknown>();
    read.mockReset().mockReturnValue(answer.promise);
    return answer;
  });
  const retry = screen.getByRole('button', { name: 'retry' });
  fireEvent.click(retry);
  fireEvent.click(retry);
  await waitFor(() => expect(retry).toBeDisabled());
  expect(retry).toHaveAttribute('aria-busy', 'true');
  for (const read of reads) expect(read).toHaveBeenCalledTimes(1);

  await act(async () => {
    answers[0].resolve([]);
    answers[1].resolve({ weights: [] });
    answers[2].resolve({});
  });
  expect(await screen.findByText('today ready')).toBeInTheDocument();
  expect(screen.getByText('weight ready')).toBeInTheDocument();
  expect(screen.getByText('heatmap ready')).toBeInTheDocument();
  expect(screen.queryByText('pageErrorTitle')).toBeNull();
  expect(observed.size).toBe(2);
  for (const node of observed) expect(node.isConnected).toBe(true);
});

it('returns to section errors once one section answers', async () => {
  renderShell();
  await screen.findByText('pageErrorTitle');
  mocks.weight.mockResolvedValue({ weights: [] });
  fireEvent.click(screen.getByRole('button', { name: 'retry' }));

  expect(await screen.findByText('weight ready')).toBeInTheDocument();
  expect(await screen.findByText('todayLoadError')).toBeInTheDocument();
  expect(screen.getByText('heatmapLoadError')).toBeInTheDocument();
  const [today, heatmap] = screen.getAllByRole('button', { name: 'retry' });
  await waitFor(() => expect(heatmap).toBeEnabled());

  mocks.meals.mockReturnValue(new Promise(() => {}));
  fireEvent.click(today);
  await waitFor(() => expect(today).toBeDisabled());
  expect(heatmap).toBeEnabled();
  expect(mocks.heatmap).toHaveBeenCalledTimes(2);
  expect(mocks.weight).toHaveBeenCalledTimes(2);
});

it('shows the page failure when opened offline and loads on reconnect', async () => {
  onlineManager.setOnline(false);
  renderShell();
  expect(await screen.findByText('pageErrorTitle')).toBeInTheDocument();
  for (const read of reads) expect(read).not.toHaveBeenCalled();

  const retry = screen.getByRole('button', { name: 'retry' });
  expect(retry).toBeEnabled();
  fireEvent.click(retry);
  expect(retry).toBeDisabled();

  mocks.meals.mockResolvedValue([]);
  mocks.weight.mockResolvedValue({ weights: [] });
  mocks.heatmap.mockResolvedValue({});
  act(() => onlineManager.setOnline(true));
  expect(await screen.findByText('today ready')).toBeInTheDocument();
  expect(await screen.findByText('weight ready')).toBeInTheDocument();
  expect(await screen.findByText('heatmap ready')).toBeInTheDocument();
  for (const read of reads) expect(read).toHaveBeenCalledTimes(1);
});
