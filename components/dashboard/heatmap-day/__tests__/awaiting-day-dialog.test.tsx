// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { type ReactNode, useRef, useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  fetchMealsByDate: vi.fn(),
  markDayComplete: vi.fn(),
  skipDay: vi.fn(),
  toastError: vi.fn(),
  push: vi.fn(),
}));

vi.mock('next-intl', () => ({
  useLocale: () => 'en',
  useTranslations: () => (key: string, params?: { calories: number }) =>
    params ? `${key} ${params.calories}` : key,
}));
vi.mock('@/hooks/ui/use-mobile', () => ({ useIsMobile: () => false }));
vi.mock('@/lib/domain/meals/meals-client', () => ({
  fetchMealsByDate: mocks.fetchMealsByDate,
}));
vi.mock('@/lib/actions/meals/day/mark-day-complete', () => ({
  markDayCompleteAction: mocks.markDayComplete,
}));
vi.mock('@/lib/actions/meals/day/skip-day', () => ({
  skipDayAction: mocks.skipDay,
}));
vi.mock('@/i18n/navigation', () => ({
  useRouter: () => ({ push: mocks.push }),
}));
vi.mock('sonner', () => ({
  toast: { error: mocks.toastError, success: vi.fn() },
}));

import { AwaitingDayDialog } from '../awaiting-day-dialog';

const DATE = '2026-10-20';

function meal(
  id: string,
  rawInput: string,
  loggedAt: string,
  kcal: number,
  grams: { protein: number; fat: number }
) {
  return {
    id,
    rawInput,
    loggedAt,
    nutrition: {
      caloriesKcal: kcal,
      proteinG: grams.protein,
      // Never measured — the total says so rather than a confident zero.
      carbohydrateG: null,
      fatG: grams.fat,
    },
  };
}

function renderDialog(skipped = false) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  const onOpenChange = vi.fn();
  const onReviewed = vi.fn();
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
  render(
    <AwaitingDayDialog
      open
      onOpenChange={onOpenChange}
      onReviewed={onReviewed}
      returnFocusRef={{ current: null }}
      userId="user-1"
      date={DATE}
      calories={900}
      skipped={skipped}
    />,
    { wrapper }
  );
  return { onOpenChange, onReviewed };
}

/** Opened from a cell outside the dialog, the way the heatmap opens it. */
function OpenedFromCell() {
  const [open, setOpen] = useState(true);
  const cellRef = useRef<HTMLButtonElement>(null);
  return (
    <>
      <button ref={cellRef} type="button">
        cell
      </button>
      <AwaitingDayDialog
        open={open}
        onOpenChange={setOpen}
        onReviewed={() => setOpen(false)}
        returnFocusRef={cellRef}
        userId="user-1"
        date={DATE}
        calories={900}
      />
    </>
  );
}

describe('AwaitingDayDialog', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'], now: new Date(2026, 9, 21, 12) });
    vi.clearAllMocks();
    // The server answers newest first.
    mocks.fetchMealsByDate.mockResolvedValue([
      meal('m2', 'cơm tấm', '2026-10-20T12:00:00.000Z', 600.4, {
        protein: 20.4,
        fat: 10,
      }),
      meal('m1', 'phở bò', '2026-10-20T01:00:00.000Z', 300.4, {
        protein: 15.3,
        fat: 4.4,
      }),
    ]);
    mocks.markDayComplete.mockResolvedValue({
      success: true,
      markedComplete: true,
    });
    mocks.skipDay.mockResolvedValue({ success: true });
  });

  it('titles the dialog with the day and lists its meals in eating order', async () => {
    renderDialog();

    expect(screen.getByRole('dialog')).toHaveAccessibleName(
      'Tuesday, October 20'
    );
    const first = await screen.findByText('Phở bò');
    const second = screen.getByText('Cơm tấm');
    expect(
      first.compareDocumentPosition(second) & Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy();
    expect(mocks.fetchMealsByDate).toHaveBeenCalledWith(
      expect.objectContaining({ date: DATE })
    );
  });

  it('totals the day on one line: macros, then kcal', async () => {
    renderDialog();

    const total = await screen.findByTestId('awaiting-day-total');
    // Label (the key, under the test's translator), macros, then kcal. No meal
    // measured carbs: a dash, not a confident zero.
    expect(total).toHaveTextContent('totalP: 35gC: —F: 14g900 kcal');
    expect(document.body).not.toHaveTextContent('20.4g');
  });

  it('names the same kcal in the note as in the total', async () => {
    const grams = { protein: 1, fat: 1 };
    mocks.fetchMealsByDate.mockResolvedValue([
      meal('m2', 'b', '2026-10-20T12:00:00.000Z', 450.5, grams),
      meal('m1', 'a', '2026-10-20T01:00:00.000Z', 449.5, grams),
    ]);
    renderDialog();

    expect(screen.getByText('confirmBody 900')).toBeInTheDocument();
    expect(await screen.findByText('901 kcal')).toBeInTheDocument();
    expect(screen.getByText('confirmBody 901')).toBeInTheDocument();
  });

  it('asks before marking the day, then marks it and advances', async () => {
    const { onReviewed } = renderDialog();
    await screen.findByText('Phở bò');

    await userEvent.click(
      screen.getByRole('button', { name: 'confirmAccept' })
    );
    // The mark is one-way: the same "are you sure?" the logging feed asks.
    const ask = await screen.findByRole('alertdialog');
    expect(within(ask).getByText('confirmTitle')).toBeInTheDocument();
    expect(mocks.markDayComplete).not.toHaveBeenCalled();

    await userEvent.click(
      within(ask).getByRole('button', { name: 'confirmAccept' })
    );

    await waitFor(() =>
      expect(mocks.markDayComplete).toHaveBeenCalledWith(
        expect.objectContaining({ date: DATE })
      )
    );
    await waitFor(() => expect(onReviewed).toHaveBeenCalledTimes(1));
  });

  it('skips the day in one tap, with no question', async () => {
    const { onReviewed } = renderDialog();

    await userEvent.click(screen.getByRole('button', { name: 'skip' }));

    expect(mocks.skipDay).toHaveBeenCalledWith({
      date: DATE,
      timezoneOffset: new Date().getTimezoneOffset(),
    });
    await waitFor(() => expect(onReviewed).toHaveBeenCalledTimes(1));
    expect(mocks.markDayComplete).not.toHaveBeenCalled();
  });

  it('closes an already skipped day without sending another skip', async () => {
    const { onOpenChange, onReviewed } = renderDialog(true);
    await userEvent.click(screen.getByRole('button', { name: 'skip' }));
    expect(onOpenChange).toHaveBeenCalledWith(false);
    expect(onReviewed).not.toHaveBeenCalled();
    expect(mocks.skipDay).not.toHaveBeenCalled();
  });

  it('keeps the day open and says so when the skip fails', async () => {
    const logged = vi.spyOn(console, 'error').mockImplementation(() => {});
    mocks.skipDay.mockRejectedValue(new Error('offline'));
    const { onOpenChange, onReviewed } = renderDialog();

    await userEvent.click(screen.getByRole('button', { name: 'skip' }));

    await waitFor(() =>
      expect(mocks.toastError).toHaveBeenCalledWith('skipError')
    );
    expect(onOpenChange).not.toHaveBeenCalled();
    expect(onReviewed).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'skip' })).toBeEnabled();
    logged.mockRestore();
  });

  it('goes back to the day on a press outside the ask', async () => {
    const { onOpenChange } = renderDialog();
    await screen.findByText('Phở bò');

    await userEvent.click(
      screen.getByRole('button', { name: 'confirmAccept' })
    );
    await screen.findByRole('alertdialog');
    fireEvent.click(
      document.querySelector('[data-slot=alert-dialog-overlay]') as Element
    );

    await waitFor(() =>
      expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
    );
    expect(mocks.skipDay).not.toHaveBeenCalled();
    expect(mocks.markDayComplete).not.toHaveBeenCalled();
    expect(onOpenChange).not.toHaveBeenCalled();
    await waitFor(() =>
      expect(
        screen.getByRole('button', { name: 'confirmAccept' })
      ).toHaveFocus()
    );
  });

  it('offers Skip in place of Cancel in the ask', async () => {
    const { onReviewed } = renderDialog();
    await screen.findByText('Phở bò');

    await userEvent.click(
      screen.getByRole('button', { name: 'confirmAccept' })
    );
    const ask = await screen.findByRole('alertdialog');
    expect(within(ask).getByText('askNote')).toBeInTheDocument();
    expect(
      within(ask).queryByRole('button', { name: 'confirmCancel' })
    ).not.toBeInTheDocument();
    await userEvent.click(within(ask).getByRole('button', { name: 'skip' }));

    await waitFor(() => expect(onReviewed).toHaveBeenCalledTimes(1));
    expect(mocks.skipDay).toHaveBeenCalledTimes(1);
    expect(mocks.markDayComplete).not.toHaveBeenCalled();
  });

  it('gives focus back to the cell it opened from on close', async () => {
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    render(
      <QueryClientProvider client={queryClient}>
        <OpenedFromCell />
      </QueryClientProvider>
    );
    await screen.findByText('Phở bò');

    await userEvent.keyboard('{Escape}');

    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'cell' })).toHaveFocus()
    );
  });

  it('opens the logging page on that day to add a missed meal', async () => {
    const { onOpenChange } = renderDialog();
    await screen.findByText('Phở bò');

    await userEvent.click(screen.getByRole('button', { name: 'addMissed' }));

    expect(mocks.push).toHaveBeenCalledWith(`/logging?date=${DATE}`);
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it('retries only the meals of that day and leaves the dialog usable', async () => {
    const user = userEvent.setup();
    const answer = Promise.withResolvers<ReturnType<typeof meal>[]>();
    mocks.fetchMealsByDate
      .mockReset()
      .mockRejectedValueOnce(new Error('offline'))
      .mockReturnValueOnce(answer.promise);
    const { onOpenChange } = renderDialog();

    const message = 'adherenceHeatmap.dayDialog.loadError';
    expect(await screen.findByText(message)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'retry' }));

    const retry = screen.getByRole('button', { name: 'retry' });
    await waitFor(() => expect(retry).toHaveAttribute('aria-busy', 'true'));
    await user.click(retry);
    expect(mocks.fetchMealsByDate).toHaveBeenCalledTimes(2);
    expect(screen.getByText(message)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'addMissed' })).toBeEnabled();

    answer.resolve([
      meal('m1', 'phở bò', '2026-10-20T01:00:00.000Z', 300, {
        protein: 15,
        fat: 4,
      }),
    ]);
    expect(await screen.findByText('Phở bò')).toBeInTheDocument();
    expect(screen.queryByText(message)).not.toBeInTheDocument();
    expect(onOpenChange).not.toHaveBeenCalled();
  });
});
