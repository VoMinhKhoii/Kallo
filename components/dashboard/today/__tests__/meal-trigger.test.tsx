// @vitest-environment jsdom
import { ArrowUpFilled } from '@kallo/icons';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { Activity } from 'react';
import { afterEach, expect, it, vi } from 'vitest';
import type { DashboardMealStream } from '@/hooks/dashboard/use-dashboard-meal-log';
import { readDraft, writeDraft } from '@/lib/domain/logging/meal-input-draft';
import { InlineMealTrigger } from '../meal-trigger';

vi.mock('@/components/billing/premium-guard-provider', () => ({
  usePremiumGuard: () => ({ locked: () => false, requirePremium: () => true }),
}));
vi.mock('@/hooks/meals/mutations/use-save-manual-meal', () => ({
  useSaveManualMeal: () => ({ userId: 'u1' }),
}));
vi.mock('@/components/logging/input/scan/dialog', () => ({
  ScanDialog: ({ selectedDate }: { selectedDate: string }) => (
    <div role="dialog">{selectedDate}</div>
  ),
}));

const date = '2026-12-23';
const idle: DashboardMealStream = {
  isActive: false,
  ticker: null,
  loaderIndex: 0,
  error: null,
  consentNotice: null,
  onRetry: vi.fn(),
  onDismiss: vi.fn(),
};

function mount(draft: { text: string } | null = null) {
  const client = new QueryClient();
  const submit = vi.fn();
  const page = (
    mode: 'visible' | 'hidden',
    streaming: DashboardMealStream,
    restoredDraft: typeof draft
  ) => (
    <QueryClientProvider client={client}>
      <Activity mode={mode}>
        <InlineMealTrigger
          userId="u1"
          todayDate={date}
          onSubmitMeal={submit}
          restoredDraft={restoredDraft}
          streaming={streaming}
        />
      </Activity>
    </QueryClientProvider>
  );
  const view = render(page('visible', idle, draft));
  return {
    submit,
    show: (mode: 'visible' | 'hidden') =>
      view.rerender(page(mode, idle, draft)),
    stream: (streaming: DashboardMealStream, next: typeof draft = null) =>
      view.rerender(page('visible', streaming, next)),
  };
}

afterEach(() => {
  cleanup();
  localStorage.clear();
});

it('keeps edits to a restored draft when the dashboard is shown again', () => {
  const draft = { text: 'Phở bò' };
  const { show, submit } = mount(draft);
  const input = screen.getByRole('textbox');
  expect(input).toHaveValue(draft.text);
  fireEvent.change(input, { target: { value: 'Phở bò tái' } });
  show('hidden');
  show('visible');
  fireEvent.click(screen.getByRole('button', { name: 'send' }));
  expect(submit).toHaveBeenCalledWith('Phở bò tái');
});

it('never reads or flushes the Log draft, including on a page hide or unload', () => {
  writeDraft('Breakfast', 'u1', date);
  const { show } = mount();
  const input = screen.getByRole('textbox');
  expect(input).toHaveValue('');
  expect(input).toHaveAttribute('maxlength', '500');
  expect(screen.getByRole('button', { name: 'open' })).toBeInTheDocument();
  fireEvent.change(input, { target: { value: 'Lunch' } });
  fireEvent(window, new Event('beforeunload'));
  show('hidden');
  show('visible');
  expect(input).toHaveValue('Lunch');
  expect(readDraft('u1', date)).toBe('Breakfast');
  expect(localStorage.getItem('nham:meal-input-manual-items-v3:u1')).toBeNull();
});

it('keeps the typed meal when scanning and waits for a deliberate submit after Telex composition', () => {
  const { submit } = mount();
  const input = screen.getByRole('textbox');
  fireEvent.change(input, { target: { value: 'Cơm bò' } });
  fireEvent.keyDown(input, { key: 'Enter', isComposing: true });
  fireEvent.keyDown(input, { key: 'Enter', shiftKey: true });
  expect(submit).not.toHaveBeenCalled();
  fireEvent.keyDown(input, { key: 'Enter' });
  expect(submit).toHaveBeenCalledWith('Cơm bò');
  fireEvent.click(screen.getByRole('button', { name: 'modePicker.ariaLabel' }));
  fireEvent.click(screen.getByText('mode.barcode'));
  expect(screen.getByRole('dialog')).toHaveTextContent(date);
  expect(input).toHaveValue('Cơm bò');
});

it('passes the selected intensity through the same menu as the feed', () => {
  const { submit } = mount({ text: 'Buffet' });
  fireEvent.click(screen.getByRole('button', { name: 'modePicker.ariaLabel' }));
  fireEvent.click(screen.getByText('mode.cheat'));
  fireEvent.click(screen.getByText('cheatIntensity.heavy'));
  fireEvent.click(screen.getByRole('button', { name: 'send' }));
  expect(submit).toHaveBeenCalledWith('Buffet', 'heavy');
});

it('restores a dismissed failure and clears the composer after saving', () => {
  const { stream } = mount();
  fireEvent.change(screen.getByRole('textbox'), { target: { value: 'Soup' } });
  stream({ ...idle, isActive: true });
  expect(screen.queryByRole('textbox')).toBeNull();
  stream({ ...idle, error: 'Offline' });
  expect(screen.getByRole('alert')).toHaveTextContent('Offline');
  stream(idle, { text: 'Soup' });
  expect(screen.getByRole('textbox')).toHaveValue('Soup');
  expect(screen.getByRole('textbox')).toHaveFocus();
  stream({ ...idle, isActive: true });
  stream(idle);
  expect(screen.getByRole('textbox')).toHaveValue('');
  expect(screen.getByRole('textbox')).toHaveFocus();
});

it('offers another analysis only for an unavailable estimate', () => {
  const { stream } = mount();
  const onRetry = vi.fn();
  stream({ ...idle, error: 'Offline', onRetry });
  expect(screen.getByRole('button', { name: 'retry' })).toBeEnabled();
  stream({
    ...idle,
    error: 'Estimate unavailable',
    estimateGone: true,
    onRetry,
  });
  expect(screen.getByRole('alert')).toHaveTextContent('Estimate unavailable');
  fireEvent.click(
    screen.getByRole('button', { name: 'streaming.analyzeAgain' })
  );
  expect(onRetry).toHaveBeenCalledOnce();
});

it('shows one localized review sheet and lets the user dismiss without saving', () => {
  const dismiss = vi.fn();
  const confirm = vi.fn();
  const { stream } = mount();
  stream({ ...idle, isActive: true });
  stream(
    {
      ...idle,
      onDismiss: dismiss,
      review: {
        spec: { sliders: [], confidence: 'medium', mealSlot: null },
        userInput: 'Buffet',
        onConfirm: confirm,
        onClarify: vi.fn(),
      },
    },
    { text: 'Buffet' }
  );
  expect(screen.getByRole('dialog')).toHaveAccessibleName('mode.cheat');
  expect(screen.getByRole('dialog')).toHaveTextContent('Buffet');
  fireEvent.click(screen.getByRole('button', { name: 'close' }));
  expect(dismiss).toHaveBeenCalledOnce();
  expect(confirm).not.toHaveBeenCalled();
});

it('sends with the solid arrow before and after an analysis', () => {
  const { stream } = mount({ text: 'Soup' });
  const solid = render(<ArrowUpFilled />).container.querySelector('path')!;
  const expectSolidSend = () =>
    expect(
      screen.getByRole('button', { name: 'send' }).querySelector('path')
        ?.outerHTML
    ).toBe(solid.outerHTML);
  expectSolidSend();
  stream({ ...idle, isActive: true });
  expect(screen.queryByRole('button', { name: 'send' })).toBeNull();
  stream(idle, { text: 'Soup again' });
  expectSolidSend();
});
