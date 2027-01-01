// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { Progress } from '@/components/dashboard/progress/progress';
import { useProgressHistory } from '@/hooks/dashboard/use-progress-history';
import { buildCalorieAdherenceHeatmapData } from '@/lib/domain/dashboard/adherence';
import common from '@/messages/en/common.json';
import dashboard from '@/messages/en/dashboard.json';
import logging from '@/messages/en/logging.json';

vi.unmock('next-intl');

const api = vi.hoisted(() => ({
  fetchWeightSummary: vi.fn(),
  fetchCalorieAdherenceHeatmap: vi.fn(),
}));
const actions = vi.hoisted(() => ({
  skipDayAction: vi.fn(),
  markDayCompleteAction: vi.fn(),
  fetchMealsByDate: vi.fn(async () => []),
  push: vi.fn(),
  error: vi.fn(),
}));
vi.mock('@/lib/domain/dashboard/dashboard-client', () => api);
vi.mock('@/lib/actions/meals/day/skip-day', () => actions);
vi.mock('@/lib/actions/meals/day/mark-day-complete', () => actions);
vi.mock('@/lib/domain/meals/meals-client', () => actions);
vi.mock('@/hooks/ui/use-mobile', () => ({ useIsMobile: () => false }));
vi.mock('@/i18n/navigation', () => ({ useRouter: () => actions }));
vi.mock('sonner', () => ({ toast: actions }));
vi.mock('@/components/dashboard/progress/weight-log-dialog', () => ({
  WeightLogDialog: () => <button type="button">Log weight</button>,
}));

const today = '2026-12-25';
const history = (range: '90d' | '371d') =>
  buildCalorieAdherenceHeatmapData({
    range,
    now: new Date(today + 'T12:00:00Z'),
    timezoneOffset: 0,
    calorieTarget: 2000,
    dailyCalories: [
      { date: '2026-05-02', calories: 2100 },
      { date: '2026-10-01', calories: 1800 },
      { date: '2026-11-11', calories: 1100 },
      { date: '2026-12-18', calories: 700 },
      { date: '2026-12-19', calories: 800 },
      { date: '2026-12-20', calories: 900 },
      { date: '2026-12-21', calories: 2000 },
      { date: '2026-12-23', calories: 2600 },
      { date: today, calories: 1300 },
    ],
    skippedDates: new Set(['2026-12-18']),
  });

function HomeProgress() {
  const progress = useProgressHistory(today);
  return (
    <Progress
      progress={progress}
      todayDate={today}
      userId="reader"
      dimmed={false}
    />
  );
}

async function openProgress() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  render(
    <NextIntlClientProvider
      locale="en"
      messages={{ dashboard, logging, common }}
      timeZone="UTC"
    >
      <QueryClientProvider client={client}>
        <HomeProgress />
      </QueryClientProvider>
    </NextIntlClientProvider>
  );
  await screen.findByText('day on target');
  return client;
}

const button = (name: string | RegExp) => screen.getByRole('button', { name });
const click = (name: string | RegExp) => fireEvent.click(button(name));

afterEach(() => {
  vi.useRealTimers();
});

beforeEach(() => {
  vi.clearAllMocks();
  actions.skipDayAction.mockResolvedValue({ success: true });
  actions.markDayCompleteAction.mockResolvedValue({ success: true });
  api.fetchWeightSummary.mockResolvedValue({
    weights: [71, 70, 69.7],
    weightDates: ['2026-11-10', '2026-12-21', '2026-12-22'],
    currentWeight: 69.7,
    todayWeight: null,
    weightPlaceholder: 70,
    goalDirection: 'down',
  });
  api.fetchCalorieAdherenceHeatmap.mockImplementation(async ({ range }) =>
    history(range)
  );
});

it('links the two cards in both directions and never substitutes a nearby measurement', async () => {
  await openProgress();
  click(/Dec 25.*kcal/);
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(screen.getByText('1,300')).toBeVisible();
  click(/Dec 21.*kcal/);
  expect(screen.getByText('2,000')).toBeVisible();
  expect(screen.getByText('70.0')).toBeVisible();
  expect(button(/Dec 21.*70.0 kg/)).toHaveAttribute('aria-pressed', 'true');
  click(/Dec 22.*69.7 kg/);
  expect(screen.getByText('—')).toBeVisible();
  expect(button(/Dec 22.*Not logged/)).toHaveAttribute('aria-pressed', 'true');
  click(/Dec 23.*kcal/);
  expect(screen.getByText('2,600')).toBeVisible();
  expect(screen.getByText('—')).toBeVisible();
  fireEvent.keyDown(button(/Dec 23.*kcal/), { key: 'Escape' });
  expect(screen.getByText('69.7')).toBeVisible();
  click('Under');
  expect(screen.getByText('days under target')).toBeVisible();
  expect(button('Under')).toHaveAttribute('aria-pressed', 'true');
  click('Under');
  expect(screen.getByText('day on target')).toBeVisible();
});

it('moves one tab stop through each chart and follows the direction of the week', async () => {
  await openProgress();
  const day = button(/Dec 21.*kcal/);
  fireEvent.keyDown(day, { key: 'ArrowRight' });
  expect(button(/Dec 22.*Not logged/)).toHaveFocus();
  expect(button(/Dec 22.*Not logged/).tabIndex).toBe(0);
  expect(button(/Dec 25.*kcal/).tabIndex).toBe(-1);
  fireEvent.keyDown(button(/Dec 22.*Not logged/), { key: 'ArrowUp' });
  expect(button(/Dec 15.*Not logged/)).toHaveFocus();
  fireEvent.keyDown(button(/Dec 22.*kg/), { key: 'Home' });
  expect(button(/Dec 21.*kg/)).toHaveFocus();
  click('90 days');
  fireEvent.keyDown(button(/Dec 21.*kcal/), { key: 'ArrowLeft' });
  await waitFor(() => expect(button(/Dec 14.*Not logged/)).toHaveFocus());
  fireEvent.keyDown(button(/Dec 14.*Not logged/), { key: 'ArrowDown' });
  expect(button(/Dec 15.*Not logged/)).toHaveFocus();
});

it('distinguishes a missing weigh-in from a measured zero or profile default', async () => {
  api.fetchWeightSummary.mockResolvedValue({
    weightDates: [],
    weights: [],
    weightPlaceholder: 68,
    currentWeight: 68,
  });
  await openProgress();
  expect(screen.getByText('No weigh-ins in this period.')).toBeVisible();
  expect(screen.queryByText('68.0')).toBeNull();
  expect(screen.getByText('—')).toBeVisible();
  expect(button('Log weight')).toBeEnabled();
});

it('keeps a real older weight in the current headline without drawing or backfilling it', async () => {
  api.fetchWeightSummary.mockResolvedValue({
    weights: [],
    weightDates: [],
    currentWeight: 72.8,
    currentWeightDate: '2025-01-17',
  });
  await openProgress();
  expect(screen.getByText('72.8')).toBeVisible();
  expect(screen.getByText('No weigh-ins in this period.')).toBeVisible();
  click(/Dec 21.*kcal/);
  expect(screen.getByText('—')).toBeVisible();
  click('Previous month');
  expect(screen.getByText('—')).toBeVisible();
  expect(screen.queryByText('72.8')).toBeNull();
});

it('loads older history on intent, pages both cards and remembers each view', async () => {
  await openProgress();
  expect(api.fetchCalorieAdherenceHeatmap).toHaveBeenCalledTimes(1);
  expect(api.fetchWeightSummary).toHaveBeenCalledTimes(1);
  click('Previous month');
  expect(screen.getByText('Nov 2026')).toBeVisible();
  expect(screen.getByText('71.0')).toBeVisible();
  expect(screen.getByText('1 day to confirm')).toBeVisible();
  expect(screen.queryByText('Log weight')).toBeNull();
  await waitFor(() =>
    expect(api.fetchWeightSummary).toHaveBeenCalledWith(
      expect.objectContaining({ range: '371d' })
    )
  );
  click('90 days');
  expect(screen.getByText('3 days to confirm')).toBeVisible();
  click('Previous 90 days');
  expect(screen.queryByText(/days? to confirm/)).toBeNull();
  expect(button('Next 90 days')).toBeEnabled();
  click('Month');
  expect(screen.getByText('Nov 2026')).toBeVisible();
  const backdrop = screen.getByRole('group', { name: 'Daily calories' });
  fireEvent.touchStart(backdrop, { touches: [{ clientX: 240, clientY: 90 }] });
  fireEvent.touchEnd(backdrop, {
    changedTouches: [{ clientX: 80, clientY: 94 }],
  });
  expect(screen.getByText('Dec 2026')).toBeVisible();
  expect(api.fetchWeightSummary).toHaveBeenCalledTimes(2);
});

it('keeps a failed earlier period distinct from an empty period and retries the failed read', async () => {
  await openProgress();
  api.fetchCalorieAdherenceHeatmap.mockRejectedValueOnce(new Error('offline'));
  click('90 days');
  click('Previous 90 days');
  expect(await screen.findByText('Earlier days didn’t load.')).toBeVisible();
  expect(screen.queryByText('days on target')).toBeNull();
  click('Try again');
  expect(
    await screen.findByRole('group', { name: 'Daily calories' })
  ).toBeVisible();
  expect(api.fetchCalorieAdherenceHeatmap).toHaveBeenCalledTimes(3);
  expect(api.fetchWeightSummary).toHaveBeenCalledTimes(2);
});

it('keeps the space for both cards mounted while a different period replaces them', async () => {
  await openProgress();
  const slot = button('Under').closest('.touch-pan-y');
  expect(slot).toHaveClass('min-h-[616px]', '@[650px]:min-h-[356px]');
  click('90 days');
  expect(slot).toContainElement(button('Under'));
  click('Previous 90 days');
  await waitFor(() => expect(slot).toContainElement(button('Under')));
  expect(button('Next 90 days')).toBeEnabled();
});

it('reviews only this month, newest first, and advances only after a successful answer', async () => {
  await openProgress();
  vi.useFakeTimers({ toFake: ['performance'] });
  actions.skipDayAction.mockRejectedValueOnce(new Error('offline'));
  click('2 days to confirm');
  const dialog = await screen.findByRole('dialog');
  expect(dialog).toHaveAccessibleName(/December 20/);
  click('Skip');
  await waitFor(() => expect(actions.error).toHaveBeenCalled());
  expect(dialog).toHaveAccessibleName(/December 20/);
  click('Skip');
  await waitFor(() => expect(dialog).toHaveAccessibleName(/December 19/));
  vi.advanceTimersByTime(299);
  click('Skip');
  api.fetchCalorieAdherenceHeatmap.mockImplementation(async ({ range }) => {
    const data = history(range);
    for (const cell of data.cells.flat()) {
      if (cell.date === '2026-12-20') cell.skipped = true;
      if (cell.date === '2026-12-19') {
        cell.status = 'logged';
        cell.ratio = 0.4;
      }
    }
    return data;
  });
  click("That's everything I ate");
  const ask = await screen.findByRole('alertdialog');
  fireEvent.click(
    within(ask).getByRole('button', { name: "That's everything I ate" })
  );
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  await waitFor(() =>
    expect(screen.queryByText(/days? to confirm/)).toBeNull()
  );
  await waitFor(() => expect(button(/Dec 19.*kcal/)).toHaveFocus());
  expect(actions.skipDayAction).toHaveBeenCalledTimes(2);
  expect(actions.markDayCompleteAction).toHaveBeenCalledWith(
    expect.objectContaining({ date: '2026-12-19' })
  );
});

it('accepts a deliberate skip of the next day after the double-click guard', async () => {
  await openProgress();
  vi.useFakeTimers({ toFake: ['performance'] });
  click('2 days to confirm');
  const dialog = await screen.findByRole('dialog');
  click('Skip');
  await waitFor(() => expect(dialog).toHaveAccessibleName(/December 19/));
  vi.advanceTimersByTime(300);
  click('Skip');
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  expect(actions.skipDayAction.mock.calls.map(([day]) => day.date)).toEqual([
    '2026-12-20',
    '2026-12-19',
  ]);
});

it('opens a single skipped day without advancing to other waiting days', async () => {
  await openProgress();
  click(/Dec 18.*Skipped/);
  click('Skip');
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(actions.skipDayAction).not.toHaveBeenCalled();
  click(/Dec 19.*Awaiting confirmation/);
  click('Add a missed meal');
  expect(actions.push).toHaveBeenCalledWith('/logging?date=2026-12-19');
});
