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
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '@/lib/core/errors/client';
import { nutritionKeys } from '@/lib/domain/nutrition/query-keys';

const mocks = vi.hoisted(() => ({
  request: vi.fn(),
  locked: vi.fn(() => false),
  toastError: vi.fn(),
}));

vi.mock('@/lib/api/client-fetch', () => ({ request: mocks.request }));
vi.mock('sonner', () => ({ toast: { error: mocks.toastError } }));
vi.mock('@/components/billing/premium-guard-provider', () => ({
  usePremiumGuard: () => ({ locked: mocks.locked }),
}));
vi.mock('@/lib/domain/nutrition/bucket-detail', () => ({
  buildNutritionView: (
    overview: { label: string },
    selectedIndex: number | null
  ) => ({
    macros: overview.label,
    micronutrients: [],
    moreNutrients: [],
    dateSpan: null,
    selectedIndex,
  }),
}));
vi.mock('../sections/day-summary', () => ({
  DaySummary: ({
    macros,
    onScopeChange,
    selectedIndex,
    onSelect,
  }: {
    macros: string;
    selectedIndex: number | null;
    onSelect: (index: number) => void;
    onScopeChange: (scope: 'all' | 'complete') => void;
  }) => (
    <div data-testid="summary">
      {macros}
      <button type="button" onClick={() => onScopeChange('all')}>
        all days
      </button>
      <button
        type="button"
        onClick={(event) => {
          event.stopPropagation();
          onSelect(0);
        }}
      >
        column {selectedIndex ?? 'none'}
      </button>
    </div>
  ),
}));
vi.mock('../sections/nutrition-header', () => ({
  NutritionHeader: ({
    resolvedRange,
    onRangeChange,
    disabled,
  }: {
    resolvedRange: string;
    onRangeChange: (range: '7d' | '30d') => void;
    disabled?: boolean;
  }) => (
    <div data-testid="range" data-range={resolvedRange}>
      <button
        type="button"
        disabled={disabled}
        onClick={() => onRangeChange('7d')}
      >
        7 days
      </button>
      <button
        type="button"
        disabled={disabled}
        onClick={() => onRangeChange('30d')}
      >
        30 days
      </button>
    </div>
  ),
}));
vi.mock('../sections/nutrient-section', () => ({
  NutrientSection: () => null,
}));
vi.mock('../sections/source-attribution', () => ({
  SourceAttribution: () => null,
}));
vi.mock('../states/empty-state', () => ({
  EmptyState: () => <p>empty prompt</p>,
}));
vi.mock('../nutrition-skeleton', () => ({
  NutritionSkeleton: () => <p>skeleton</p>,
}));
vi.mock('../states/inline-error', () => ({
  InlineError: ({
    message,
    onRetry,
    isRetrying,
  }: {
    message: string;
    onRetry: () => void;
    isRetrying: boolean;
  }) => (
    <div data-testid="hard-error">
      {message}
      <button type="button" disabled={isRetrying} onClick={onRetry}>
        hard retry
      </button>
    </div>
  ),
}));

import { RegionalProvider } from '@/components/providers/regional-provider';
import { NutritionShell } from '../nutrition-shell';

function overview(label: string, micronutrientsLocked = false) {
  return {
    label,
    resolvedRange: '7d',
    loggedDays: 3,
    micronutrientsLocked,
    daySeries: { series: [] },
    calorieAverages: null,
    previousCalorieAverages: null,
  };
}

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

function renderShell() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  render(
    <QueryClientProvider client={client}>
      <NutritionShell />
    </QueryClientProvider>
  );
  return client;
}

async function failRefresh(client: QueryClient, error: unknown) {
  mocks.request.mockRejectedValueOnce(error);
  await act(async () => {
    await client.refetchQueries({ queryKey: nutritionKeys.all });
  });
}

describe('NutritionShell recovery', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.locked.mockReturnValue(false);
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => onlineManager.setOnline(true));

  it('keeps the sloth and its retry on a hard failure, with no zeros, prompt or toast', async () => {
    mocks.request.mockRejectedValueOnce(new Error('offline'));
    renderShell();

    expect(await screen.findByTestId('hard-error')).toHaveTextContent(
      'errors.overview'
    );
    expect(screen.queryByTestId('summary')).toBeNull();
    expect(screen.queryByText('empty prompt')).toBeNull();
    expect(mocks.toastError).not.toHaveBeenCalled();
    expect(console.error).toHaveBeenCalledTimes(1);
  });

  it('keeps cached figures with one toast and no inline warning when a refresh fails', async () => {
    mocks.request.mockResolvedValueOnce(overview('week figures'));
    const client = renderShell();
    expect(await screen.findByTestId('summary')).toHaveTextContent(
      'week figures'
    );

    await failRefresh(client, new Error('offline'));

    await waitFor(() => expect(mocks.toastError).toHaveBeenCalledTimes(1));
    expect(mocks.toastError).toHaveBeenCalledWith('errors.refreshError');
    expect(screen.getByTestId('summary')).toHaveTextContent('week figures');
    expect(screen.queryByRole('status')).toBeNull();
    expect(screen.queryByText('errors.refreshError')).toBeNull();
    expect(screen.queryByTestId('hard-error')).toBeNull();

    await failRefresh(client, new Error('still offline'));

    expect(screen.getByTestId('summary')).toHaveTextContent('week figures');
    expect(mocks.toastError).toHaveBeenCalledTimes(1);
  });

  it('toasts a later failure again once a refresh has landed in between', async () => {
    mocks.request.mockResolvedValueOnce(overview('week figures'));
    const client = renderShell();
    await screen.findByTestId('summary');

    await failRefresh(client, new Error('offline'));
    await waitFor(() => expect(mocks.toastError).toHaveBeenCalledTimes(1));

    mocks.request.mockResolvedValueOnce(overview('fresh figures'));
    await act(async () => {
      await client.refetchQueries({ queryKey: nutritionKeys.all });
    });
    expect(await screen.findByText('fresh figures')).toBeInTheDocument();

    await failRefresh(client, new Error('offline again'));
    await waitFor(() => expect(mocks.toastError).toHaveBeenCalledTimes(2));
    expect(screen.getByTestId('summary')).toHaveTextContent('fresh figures');
  });

  it('drops the picked day when the week starts on another day', async () => {
    mocks.request.mockImplementation(async () => overview('week figures'));
    const client = new QueryClient();
    const shell = (weekStartsOn: number) => (
      <QueryClientProvider client={client}>
        <RegionalProvider country={null} weekStartsOn={weekStartsOn}>
          <NutritionShell />
        </RegionalProvider>
      </QueryClientProvider>
    );
    const { rerender } = render(shell(1));
    fireEvent.click(await screen.findByText('column none'));
    expect(screen.getByText('column 0')).toBeInTheDocument();

    rerender(shell(0));
    expect(await screen.findByText('column none')).toBeInTheDocument();
    expect(mocks.request.mock.lastCall?.[0]).toContain('weekStart=0');
  });

  it('retries a hard failure in place, busy until the overview lands', async () => {
    mocks.request.mockRejectedValueOnce(new Error('offline'));
    renderShell();
    await screen.findByTestId('hard-error');

    const pending = deferred<ReturnType<typeof overview>>();
    mocks.request.mockReturnValueOnce(pending.promise);
    const retry = screen.getByRole('button', { name: 'hard retry' });
    fireEvent.click(retry);
    await waitFor(() => expect(retry).toBeDisabled());
    expect(screen.queryByText('skeleton')).toBeNull();
    expect(mocks.request).toHaveBeenCalledTimes(2);
    expect(mocks.request.mock.calls[1][0]).toContain('range=auto');

    await act(async () => pending.resolve(overview('fresh figures')));

    expect(await screen.findByText('fresh figures')).toBeInTheDocument();
    expect(screen.queryByTestId('hard-error')).toBeNull();
    expect(mocks.toastError).not.toHaveBeenCalled();
  });

  it('never shows the previous range under a new range that failed', async () => {
    mocks.request.mockResolvedValueOnce(overview('week figures'));
    renderShell();
    await screen.findByTestId('summary');

    mocks.request.mockRejectedValueOnce(new Error('offline'));
    fireEvent.click(screen.getByRole('button', { name: '30 days' }));

    expect(await screen.findByTestId('hard-error')).toBeInTheDocument();
    expect(screen.queryByText('week figures')).toBeNull();
    expect(mocks.request.mock.calls[1][0]).toContain('range=30d');
  });

  it('never shows another day scope under a scope that failed', async () => {
    mocks.request.mockResolvedValueOnce(overview('complete days'));
    renderShell();
    await screen.findByTestId('summary');

    mocks.request.mockRejectedValueOnce(new Error('offline'));
    fireEvent.click(screen.getByRole('button', { name: 'all days' }));

    expect(await screen.findByTestId('hard-error')).toBeInTheDocument();
    expect(screen.queryByText('complete days')).toBeNull();
  });

  it('drops cached figures when the refresh says access is gone', async () => {
    mocks.request.mockResolvedValueOnce(overview('week figures'));
    const client = renderShell();
    await screen.findByTestId('summary');

    await failRefresh(client, new ApiError('UNAUTHORIZED', 401, false));

    expect(await screen.findByTestId('hard-error')).toBeInTheDocument();
    expect(screen.queryByText('week figures')).toBeNull();
  });

  it('drops unlocked cached figures once micronutrients are locked', async () => {
    mocks.request.mockResolvedValueOnce(overview('premium figures', false));
    const client = renderShell();
    await screen.findByTestId('summary');

    mocks.locked.mockReturnValue(true);
    await failRefresh(client, new Error('offline'));

    expect(await screen.findByTestId('hard-error')).toBeInTheDocument();
    expect(screen.queryByText('premium figures')).toBeNull();
  });

  it('keeps the old range off screen through a retry that fails again', async () => {
    mocks.request.mockResolvedValueOnce(overview('week figures'));
    renderShell();
    await screen.findByTestId('summary');

    mocks.request.mockRejectedValueOnce(new Error('offline'));
    fireEvent.click(screen.getByRole('button', { name: '30 days' }));
    await screen.findByTestId('hard-error');

    const pending = deferred<ReturnType<typeof overview>>();
    mocks.request.mockReturnValueOnce(pending.promise);
    const retry = screen.getByRole('button', { name: 'hard retry' });
    fireEvent.click(retry);
    await waitFor(() => expect(mocks.request).toHaveBeenCalledTimes(3));
    expect(retry).toBeDisabled();
    expect(screen.queryByText('week figures')).toBeNull();

    await act(async () => pending.reject(new Error('offline')));
    await waitFor(() => expect(retry).toBeEnabled());
    expect(screen.queryByText('week figures')).toBeNull();
  });

  it('returns to the loaded week from a failed range without another read', async () => {
    mocks.request.mockResolvedValueOnce(overview('week figures'));
    renderShell();
    await screen.findByTestId('summary');

    mocks.request.mockRejectedValueOnce(new Error('offline'));
    fireEvent.click(screen.getByRole('button', { name: '30 days' }));
    await screen.findByTestId('hard-error');
    expect(screen.getByTestId('range')).toHaveAttribute('data-range', '30d');

    mocks.request.mockReturnValueOnce(new Promise(() => {}));
    fireEvent.click(screen.getByRole('button', { name: 'hard retry' }));
    fireEvent.click(screen.getByRole('button', { name: '7 days' }));

    expect(await screen.findByText(/week figures/)).toBeInTheDocument();
    expect(screen.queryByTestId('hard-error')).toBeNull();
    expect(mocks.request).toHaveBeenCalledTimes(3);
  });

  it('returns to the loaded complete days from a failed day scope', async () => {
    mocks.request.mockResolvedValueOnce(overview('complete days'));
    renderShell();
    await screen.findByTestId('summary');

    mocks.request.mockRejectedValueOnce(new Error('offline'));
    fireEvent.click(screen.getByRole('button', { name: 'all days' }));
    await screen.findByTestId('hard-error');
    fireEvent.click(
      screen.getByRole('button', { name: /rhythm.completeDays/ })
    );

    expect(await screen.findByTestId('summary')).toHaveTextContent(
      'complete days'
    );
    expect(mocks.request).toHaveBeenCalledTimes(2);
  });

  it('fails a range opened offline, then loads it on reconnect', async () => {
    mocks.request.mockResolvedValueOnce(overview('week figures'));
    renderShell();
    await screen.findByTestId('summary');

    act(() => onlineManager.setOnline(false));
    fireEvent.click(screen.getByRole('button', { name: '30 days' }));
    expect(await screen.findByTestId('hard-error')).toBeInTheDocument();
    expect(screen.queryByText('week figures')).toBeNull();

    const retry = screen.getByRole('button', { name: 'hard retry' });
    expect(retry).toBeEnabled();
    fireEvent.click(retry);
    expect(retry).toBeDisabled();
    expect(mocks.request).toHaveBeenCalledTimes(1);

    mocks.request.mockResolvedValueOnce(overview('month figures'));
    act(() => onlineManager.setOnline(true));
    expect(await screen.findByText('month figures')).toBeInTheDocument();
    expect(mocks.request).toHaveBeenCalledTimes(2);
  });

  it('never places figures that lost access under a new range', async () => {
    mocks.request.mockResolvedValueOnce(overview('week figures'));
    const client = renderShell();
    await screen.findByTestId('summary');
    await failRefresh(client, new ApiError('UNAUTHORIZED', 401, false));
    await screen.findByTestId('hard-error');

    mocks.request.mockReturnValueOnce(new Promise(() => {}));
    fireEvent.click(screen.getByRole('button', { name: '30 days' }));

    expect(await screen.findByText('skeleton')).toBeInTheDocument();
    expect(screen.queryByText('week figures')).toBeNull();
  });
});
