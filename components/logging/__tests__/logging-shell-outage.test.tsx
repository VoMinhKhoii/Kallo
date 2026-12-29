// @vitest-environment jsdom
import {
  onlineManager,
  QueryClient,
  QueryClientProvider,
} from '@tanstack/react-query';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { loggingDayKeys } from '@/lib/domain/meals/query-keys';
import { LoggingShell } from '../logging-shell';

const reads = vi.hoisted(() => ({ day: vi.fn(), dates: vi.fn() }));

vi.mock('@/lib/domain/meals/meals-client', () => ({
  fetchLoggingDay: reads.day,
  fetchMealDateSummaries: reads.dates,
}));
vi.mock('@/hooks/meals/queries/use-prefetch-dates', () => ({
  usePrefetchDates: vi.fn(),
}));
vi.mock('@/components/billing/premium-guard-provider', () => ({
  usePremiumGuard: () => ({ locked: () => false, openPaywall: vi.fn() }),
}));
vi.mock('@/components/privacy/ai-consent-provider', () => ({
  useAiConsent: () => ({ gate: { ensure: async () => true } }),
}));
vi.mock('@/components/logging/feed/composer/empty-prompt', () => ({
  EmptyPrompt: () => null,
}));
vi.mock('@/components/logging/feed/macro-summary', () => ({
  MacroSummary: () => <div data-testid="macro-summary" />,
}));
vi.mock('next/navigation', () => ({
  useSearchParams: () => new URLSearchParams(),
}));

const DATE = '2026-05-03';
const DRAFT = 'Phở bò và cơm';
const EMPTY_DAY = {
  persistedMeals: [],
  pendingConfirmations: [],
  markedComplete: false,
};
const DATES = [{ date: DATE, kcal: 900 }];
const offline = () => new Error('offline');

beforeEach(() => {
  localStorage.clear();
  reads.day.mockReset();
  reads.dates.mockReset();
});

afterEach(() => {
  onlineManager.setOnline(true);
});

function renderShell({ cachedDay = false } = {}) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  if (cachedDay) {
    client.setQueryData(
      loggingDayKeys.byUserDateOffset(
        'u1',
        DATE,
        new Date().getTimezoneOffset()
      ),
      EMPTY_DAY
    );
  }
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
        initialDate={DATE}
      />
    </QueryClientProvider>
  );
}

const settle = (run: () => void) =>
  act(async () => {
    run();
    await new Promise((resolve) => setTimeout(resolve, 5));
  });
const dayRetry = () => screen.queryByRole('button', { name: 'retryDay' });
const datesRetries = () => screen.queryAllByRole('button', { name: 'retry' });

function expectOneRecovery() {
  expect(dayRetry()).toBeInTheDocument();
  expect(datesRetries()).toHaveLength(0);
  expect(screen.queryByText('failedToLoadDates')).not.toBeInTheDocument();
  expect(screen.queryByText('noPreviousMeals')).not.toBeInTheDocument();
  expect(screen.queryByTestId('macro-summary')).not.toBeInTheDocument();
  expect(screen.getByLabelText('selectDate')).toBeEnabled();
  expect(screen.getByRole('navigation')).toBeInTheDocument();
}

async function renderBothDown() {
  reads.day.mockRejectedValueOnce(offline());
  reads.dates.mockRejectedValueOnce(offline());
  renderShell();
  await screen.findByRole('button', { name: 'retryDay' });
  await settle(() => undefined);
  expectOneRecovery();
}

async function pressWithBothDown() {
  await renderBothDown();
  expect(reads.day).toHaveBeenCalledTimes(1);
  expect(reads.dates).toHaveBeenCalledTimes(1);

  fireEvent.change(screen.getByRole('textbox'), { target: { value: DRAFT } });
  const day = Promise.withResolvers<typeof EMPTY_DAY>();
  const dates = Promise.withResolvers<typeof DATES>();
  reads.day.mockReturnValueOnce(day.promise);
  reads.dates.mockReturnValueOnce(dates.promise);
  await userEvent.click(screen.getByRole('button', { name: 'retryDay' }));

  expectOneRecovery();
  expect(dayRetry()).toHaveAttribute('aria-busy', 'true');
  expect(dayRetry()).toBeDisabled();
  expect(reads.day).toHaveBeenCalledTimes(2);
  expect(reads.dates).toHaveBeenCalledTimes(2);
  return { day, dates };
}

it('recovers the day and its dates from one press', async () => {
  const { day, dates } = await pressWithBothDown();

  await settle(() => day.resolve(EMPTY_DAY));
  expect(dayRetry()).not.toBeInTheDocument();
  expect(screen.getByTestId('macro-summary')).toBeInTheDocument();
  expect(datesRetries()).toHaveLength(0);
  expect(screen.queryByText('noPreviousMeals')).not.toBeInTheDocument();

  await settle(() => dates.resolve(DATES));
  expect(datesRetries()).toHaveLength(0);
  expect(screen.getAllByLabelText('hasMealIndicator').length).toBeGreaterThan(
    0
  );
  expect(screen.getByRole('textbox')).toHaveValue(DRAFT);
});

it('leaves the dates their own retry when only the day comes back', async () => {
  const { day, dates } = await pressWithBothDown();
  await settle(() => day.resolve(EMPTY_DAY));
  await settle(() => dates.reject(offline()));

  expect(dayRetry()).not.toBeInTheDocument();
  expect(datesRetries()).toHaveLength(2);
  for (const retry of datesRetries()) expect(retry).toBeEnabled();

  reads.dates.mockResolvedValueOnce(DATES);
  await userEvent.click(datesRetries()[0]);
  await settle(() => undefined);
  expect(datesRetries()).toHaveLength(0);
  expect(reads.day).toHaveBeenCalledTimes(2);
  expect(reads.dates).toHaveBeenCalledTimes(3);
  expect(screen.getByRole('textbox')).toHaveValue(DRAFT);
});

it('retries only the day once the dates came back', async () => {
  const { day, dates } = await pressWithBothDown();
  await settle(() => dates.resolve(DATES));
  expect(dayRetry()).toHaveAttribute('aria-busy', 'true');
  await settle(() => day.reject(offline()));

  expect(dayRetry()).toBeEnabled();
  expect(datesRetries()).toHaveLength(0);
  reads.day.mockResolvedValueOnce(EMPTY_DAY);
  await userEvent.click(screen.getByRole('button', { name: 'retryDay' }));
  await settle(() => undefined);
  expect(reads.day).toHaveBeenCalledTimes(3);
  expect(reads.dates).toHaveBeenCalledTimes(2);
  expect(screen.getByRole('textbox')).toHaveValue(DRAFT);
});

it('never asks twice for dates that are still on their way', async () => {
  const { day, dates } = await pressWithBothDown();
  await settle(() => day.reject(offline()));
  expectOneRecovery();

  reads.day.mockResolvedValueOnce(EMPTY_DAY);
  await userEvent.click(screen.getByRole('button', { name: 'retryDay' }));
  await settle(() => undefined);
  expect(reads.day).toHaveBeenCalledTimes(3);
  expect(reads.dates).toHaveBeenCalledTimes(2);
  expect(datesRetries()).toHaveLength(0);
  await settle(() => dates.resolve(DATES));
});

it('joins the two failures only once the second read has failed too', async () => {
  const day = Promise.withResolvers<typeof EMPTY_DAY>();
  reads.day.mockReturnValueOnce(day.promise);
  reads.dates.mockRejectedValueOnce(offline());
  renderShell();
  await settle(() => undefined);
  expect(datesRetries()).toHaveLength(2);
  expect(dayRetry()).not.toBeInTheDocument();

  await settle(() => day.reject(offline()));
  expectOneRecovery();
});

it('still opens another day while both reads are down', async () => {
  await renderBothDown();

  reads.day.mockResolvedValueOnce(EMPTY_DAY);
  await userEvent.click(screen.getByLabelText('selectDate'));
  const week = within(screen.getByTestId('mobile-week-slider'));
  await userEvent.click(week.getByRole('button', { name: /May 2\b/ }));
  await settle(() => undefined);

  expect(reads.day).toHaveBeenLastCalledWith(
    expect.objectContaining({ date: '2026-05-02' })
  );
  expect(dayRetry()).not.toBeInTheDocument();
  expect(datesRetries()).toHaveLength(2);
  expect(reads.dates).toHaveBeenCalledTimes(1);
});

it('offers one recovery when both first reads are paused offline', async () => {
  onlineManager.setOnline(false);
  reads.day.mockResolvedValue(EMPTY_DAY);
  reads.dates.mockResolvedValue(DATES);
  renderShell();
  await screen.findByRole('button', { name: 'retryDay' });
  await settle(() => undefined);
  expectOneRecovery();
  expect(
    screen.queryByTestId('mobile-picker-skeleton')
  ).not.toBeInTheDocument();

  await userEvent.click(screen.getByRole('button', { name: 'retryDay' }));
  expect(dayRetry()).toHaveAttribute('aria-busy', 'true');
  expect(reads.day).not.toHaveBeenCalled();

  await settle(() => onlineManager.setOnline(true));
  expect(dayRetry()).not.toBeInTheDocument();
  expect(datesRetries()).toHaveLength(0);
  expect(reads.day).toHaveBeenCalledTimes(1);
  expect(reads.dates).toHaveBeenCalledTimes(1);
});

it('keeps a cached day usable beside the dates retry', async () => {
  reads.day.mockRejectedValue(offline());
  reads.dates.mockRejectedValueOnce(offline());
  renderShell({ cachedDay: true });
  await settle(() => undefined);

  expect(screen.getByTestId('macro-summary')).toBeInTheDocument();
  expect(dayRetry()).not.toBeInTheDocument();
  expect(datesRetries()).toHaveLength(2);
});
