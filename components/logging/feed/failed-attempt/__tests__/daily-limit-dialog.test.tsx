// @vitest-environment jsdom
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { useRef, useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DailyLimitDialog } from '@/components/logging/feed/failed-attempt/daily-limit-dialog';
import { MealInput } from '@/components/logging/input/composer/meal-input';
import type { MealInputHandle } from '@/lib/domain/logging/meal-input-handle';
import type { InputMode } from '@/lib/domain/logging/types';

const searchHookResult = { data: [], isFetching: false };
vi.mock('@/hooks/meals/queries/use-ingredient-search', () => ({
  useIngredientSearch: () => searchHookResult,
}));

vi.mock('@/components/billing/premium-guard-provider', () => ({
  usePremiumGuard: () => ({
    locked: () => false,
    requirePremium: () => true,
    openPaywall: vi.fn(),
  }),
}));

const touch = vi.hoisted(() => ({ sheet: vi.fn(() => false) }));
vi.mock('@/components/logging/input/composer/use-touch-sheet', () => ({
  useTouchSheet: touch.sheet,
}));

afterEach(() => {
  cleanup();
  localStorage.clear();
  touch.sheet.mockReturnValue(false);
});

function LimitedComposer() {
  const inputRef = useRef<MealInputHandle>(null);
  const [mode, setMode] = useState<InputMode>('normal');
  const [open, setOpen] = useState(true);
  return (
    <>
      <MealInput
        userId="test-user"
        ref={inputRef}
        onSubmit={() => {}}
        mode={mode}
        onModeChange={setMode}
        onManualSave={async () => {}}
      />
      <DailyLimitDialog
        open={open}
        onOpenChange={setOpen}
        onEnterManually={() => {
          setOpen(false);
          inputRef.current?.selectMode('manual');
        }}
        focusComposer={() => inputRef.current?.focus()}
      />
    </>
  );
}

describe('DailyLimitDialog', () => {
  it('offers Enter manually and Keep note, and only the first opens manual', () => {
    const onEnterManually = vi.fn();
    const onOpenChange = vi.fn();
    render(
      <DailyLimitDialog
        open
        onOpenChange={onOpenChange}
        onEnterManually={onEnterManually}
        focusComposer={vi.fn()}
      />
    );

    expect(
      screen.getByRole('alertdialog', {
        name: 'failedAttempt.dailyLimit.title',
      })
    ).toHaveAccessibleDescription('failedAttempt.dailyLimit.body');

    fireEvent.click(
      screen.getByRole('button', { name: 'failedAttempt.dailyLimit.keepNote' })
    );
    expect(onOpenChange).toHaveBeenCalledWith(false);
    expect(onEnterManually).not.toHaveBeenCalled();

    fireEvent.click(
      screen.getByRole('button', {
        name: 'failedAttempt.dailyLimit.enterManually',
      })
    );
    expect(onEnterManually).toHaveBeenCalledTimes(1);
  });

  it('renders nothing while closed', () => {
    render(
      <DailyLimitDialog
        open={false}
        onOpenChange={vi.fn()}
        onEnterManually={vi.fn()}
        focusComposer={vi.fn()}
      />
    );
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
  });

  describe('focus after it closes on a wide screen', () => {
    it('Enter manually lands on the first ingredient search', async () => {
      render(<LimitedComposer />);

      fireEvent.click(
        screen.getByRole('button', {
          name: 'failedAttempt.dailyLimit.enterManually',
        })
      );

      await waitFor(() =>
        expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
      );
      await waitFor(() =>
        expect(
          screen.getByRole('combobox', {
            name: 'manualLogging.searchPlaceholder',
          })
        ).toHaveFocus()
      );
    });

    it('Keep note goes back to the composer textarea', async () => {
      render(<LimitedComposer />);

      fireEvent.click(
        screen.getByRole('button', {
          name: 'failedAttempt.dailyLimit.keepNote',
        })
      );

      await waitFor(() =>
        expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
      );
      await waitFor(() => expect(screen.getByRole('textbox')).toHaveFocus());
    });
  });

  it('leaves focus to the sheet and the default return on touch layouts', async () => {
    touch.sheet.mockReturnValue(true);
    const focusComposer = vi.fn();
    function TouchDialog() {
      const [open, setOpen] = useState(true);
      return (
        <DailyLimitDialog
          open={open}
          onOpenChange={setOpen}
          onEnterManually={() => setOpen(false)}
          focusComposer={focusComposer}
        />
      );
    }
    render(<TouchDialog />);

    fireEvent.click(
      screen.getByRole('button', {
        name: 'failedAttempt.dailyLimit.enterManually',
      })
    );

    await waitFor(() =>
      expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
    );
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(focusComposer).not.toHaveBeenCalled();
  });
});
