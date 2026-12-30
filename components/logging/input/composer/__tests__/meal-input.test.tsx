// @vitest-environment jsdom
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createRef, type RefObject, useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ScanDialogProps } from '@/components/logging/input/scan/use-dialog';
import type { IngredientSearchResult } from '@/lib/domain/logging/manual-logging';
import type { MealInputHandle } from '@/lib/domain/logging/meal-input-handle';
import type { InputMode } from '@/lib/domain/logging/types';
import { MealInput } from '../meal-input';

const STORAGE_KEY = 'nham:meal-input-draft:test-user';
const MANUAL_ROWS_KEY = 'nham:meal-input-manual-items-v3:test-user';

const riceResult: IngredientSearchResult = {
  id: 'fct-rice',
  namePrimary: 'Cơm trắng',
  nameEn: 'White rice',
  nameAlt: null,
  state: 'cooked',
  similarity: 0.9,
  per100g: { caloriesKcal: 130, proteinG: 2.7, carbohydrateG: 28, fatG: 0.3 },
};

// Stable return object: useQuery data is referentially stable across renders;
// the mock must be too, or the combobox's render-adjustment would loop.
const searchHookResult = { data: [riceResult], isFetching: false };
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

vi.mock('@/components/logging/input/scan/dialog', () => ({
  ScanDialog: ({
    isOpen,
    selectedDate,
    onOpenChange,
    onSuccess,
  }: ScanDialogProps) =>
    isOpen ? (
      <button
        type="button"
        onClick={() => {
          onSuccess();
          onOpenChange(false);
        }}
      >
        {selectedDate}
      </button>
    ) : null,
}));

const touch = vi.hoisted(() => ({ sheet: vi.fn(() => false) }));
vi.mock('@/components/logging/input/composer/use-touch-sheet', () => ({
  useTouchSheet: touch.sheet,
}));

beforeEach(() => {
  localStorage.clear();
  vi.useFakeTimers({ shouldAdvanceTime: true });
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  touch.sheet.mockReturnValue(false);
});

function ModeSwitchingInput({
  inputRef,
}: {
  inputRef: RefObject<MealInputHandle | null>;
}) {
  const [mode, setMode] = useState<InputMode>('normal');
  return (
    <MealInput
      userId="test-user"
      ref={inputRef}
      onSubmit={() => {}}
      mode={mode}
      onModeChange={setMode}
      onManualSave={async () => {}}
    />
  );
}

it('shows the consent action only for the refused draft and keeps the field focused on edits', async () => {
  const user = userEvent.setup();
  const onReview = vi.fn();
  render(
    <MealInput
      userId="test-user"
      onSubmit={vi.fn()}
      consentNotice={{ draft: 'Pho', onReview }}
    />
  );
  const input = screen.getByRole('textbox');
  await user.type(input, 'Pho');
  expect(screen.getByRole('alert')).toBeVisible();
  await user.type(input, ' and tea');
  expect(screen.queryByRole('alert')).toBeNull();
  expect(input).toHaveFocus();
  expect(input).toHaveValue('Pho and tea');
  expect(onReview).not.toHaveBeenCalled();
});

it('reserves toast clearance for the docked Logging field alone', () => {
  const quick = { draft: '', sendLabel: 'Send' };
  const { container } = render(
    <>
      <MealInput userId="test-user" onSubmit={vi.fn()} quick={quick} />
      <MealInput userId="test-user" onSubmit={vi.fn()} />
      <MealInput userId="test-user" onSubmit={vi.fn()} quick={quick} />
    </>
  );
  const fields = container.querySelectorAll('textarea[data-meal-input]');
  expect(fields).toHaveLength(3);
  expect([...container.querySelectorAll('#meal-input')]).toEqual([fields[1]]);
});

describe('MealInput localStorage persistence', () => {
  it('restores draft from localStorage on mount', () => {
    localStorage.setItem(STORAGE_KEY, 'saved draft');
    render(<MealInput userId="test-user" onSubmit={() => {}} />);
    const textarea = screen.getByRole('textbox');
    expect(textarea).toHaveValue('saved draft');
  });

  it('saves input to localStorage after debounce', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    render(<MealInput userId="test-user" onSubmit={() => {}} />);
    const textarea = screen.getByRole('textbox');

    await user.type(textarea, 'phở bò');
    // Debounce hasn't fired yet
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull();

    // Advance past debounce
    vi.advanceTimersByTime(600);
    expect(localStorage.getItem(STORAGE_KEY)).toBe('phở bò');
  });

  it('clears localStorage when clear() is called via ref', () => {
    localStorage.setItem(STORAGE_KEY, 'old draft');
    const ref = createRef<MealInputHandle>();
    render(<MealInput userId="test-user" ref={ref} onSubmit={() => {}} />);

    act(() => ref.current?.clear());
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull();
    expect(screen.getByRole('textbox')).toHaveValue('');
  });

  it('getText() returns current textarea value', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const ref = createRef<MealInputHandle>();
    render(<MealInput userId="test-user" ref={ref} onSubmit={() => {}} />);

    await user.type(screen.getByRole('textbox'), 'bún chả');
    expect(ref.current?.getText()).toBe('bún chả');
  });

  it('setText() updates textarea value and localStorage', () => {
    const ref = createRef<MealInputHandle>();
    render(<MealInput userId="test-user" ref={ref} onSubmit={() => {}} />);

    act(() => ref.current?.setText('cơm tấm'));
    expect(screen.getByRole('textbox')).toHaveValue('cơm tấm');
    expect(localStorage.getItem(STORAGE_KEY)).toBe('cơm tấm');
  });

  it('submit button is disabled when input is empty', () => {
    render(<MealInput userId="test-user" onSubmit={() => {}} />);
    expect(screen.getByRole('button', { name: /submit/i })).toBeDisabled();
  });

  it('submit button is enabled when input has content', () => {
    localStorage.setItem(STORAGE_KEY, 'food');
    render(<MealInput userId="test-user" onSubmit={() => {}} />);
    expect(screen.getByRole('button', { name: /submit/i })).toBeEnabled();
  });

  it('keeps the ingredient rows hidden in normal mode', () => {
    render(<MealInput userId="test-user" onSubmit={() => {}} mode="normal" />);

    expect(
      screen.queryByPlaceholderText('manualLogging.searchPlaceholder')
    ).not.toBeInTheDocument();
  });

  it('shows ingredient search rows when mode prop is manual', () => {
    render(<MealInput userId="test-user" onSubmit={() => {}} mode="manual" />);

    expect(
      screen.getByPlaceholderText('manualLogging.searchPlaceholder')
    ).toBeVisible();
    expect(
      screen.getByPlaceholderText('manualLogging.gramsPlaceholder')
    ).toBeVisible();
    expect(
      screen.getByRole('button', { name: 'manualLogging.addItem' })
    ).toBeVisible();
  });

  it('submit is disabled in manual mode until a row has an ingredient and grams', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    render(<MealInput userId="test-user" onSubmit={() => {}} mode="manual" />);

    expect(screen.getByRole('button', { name: /submit/i })).toBeDisabled();

    await user.click(
      screen.getByPlaceholderText('manualLogging.searchPlaceholder')
    );
    await user.click(screen.getByRole('option', { name: /Cơm trắng/ }));
    expect(screen.getByRole('button', { name: /submit/i })).toBeDisabled();

    await user.type(
      screen.getByPlaceholderText('manualLogging.gramsPlaceholder'),
      '150'
    );
    expect(screen.getByRole('button', { name: /submit/i })).toBeEnabled();
  });

  it('getManualRows() returns the picked ingredient with grams', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const ref = createRef<MealInputHandle>();
    render(
      <MealInput
        userId="test-user"
        ref={ref}
        onSubmit={() => {}}
        mode="manual"
      />
    );

    await user.click(
      screen.getByPlaceholderText('manualLogging.searchPlaceholder')
    );
    await user.click(screen.getByRole('option', { name: /Cơm trắng/ }));
    await user.type(
      screen.getByPlaceholderText('manualLogging.gramsPlaceholder'),
      '150'
    );

    const rows = ref.current?.getManualRows() ?? [];
    expect(rows).toHaveLength(1);
    expect(rows[0].ingredient?.id).toBe('fct-rice');
    expect(rows[0].grams).toBe('150');
  });

  it('persists manual rows to the v3 draft key and restores them on mount', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const { unmount } = render(
      <MealInput userId="test-user" onSubmit={() => {}} mode="manual" />
    );

    await user.click(
      screen.getByPlaceholderText('manualLogging.searchPlaceholder')
    );
    await user.click(screen.getByRole('option', { name: /Cơm trắng/ }));
    await user.type(
      screen.getByPlaceholderText('manualLogging.gramsPlaceholder'),
      '150'
    );
    act(() => {
      vi.advanceTimersByTime(600);
    });
    expect(localStorage.getItem(MANUAL_ROWS_KEY)).not.toBeNull();
    unmount();

    render(<MealInput userId="test-user" onSubmit={() => {}} mode="manual" />);
    expect(
      screen.getByPlaceholderText('manualLogging.searchPlaceholder')
    ).toHaveValue('Cơm trắng');
    expect(
      screen.getByPlaceholderText('manualLogging.gramsPlaceholder')
    ).toHaveValue('150');
  });

  it('ignores an incompatible legacy manual draft', () => {
    localStorage.setItem(
      'nham:meal-input-manual-items',
      JSON.stringify([{ id: '1', qty: '1 bowl', name: 'rice' }])
    );

    render(<MealInput userId="test-user" onSubmit={() => {}} mode="manual" />);

    expect(
      screen.getByPlaceholderText('manualLogging.searchPlaceholder')
    ).toHaveValue('');
  });

  it('clear() resets manual rows and the draft', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const ref = createRef<MealInputHandle>();
    render(
      <MealInput
        userId="test-user"
        ref={ref}
        onSubmit={() => {}}
        mode="manual"
      />
    );

    await user.click(
      screen.getByPlaceholderText('manualLogging.searchPlaceholder')
    );
    await user.click(screen.getByRole('option', { name: /Cơm trắng/ }));
    await user.type(
      screen.getByPlaceholderText('manualLogging.gramsPlaceholder'),
      '150'
    );

    act(() => ref.current?.clear());

    expect(localStorage.getItem(MANUAL_ROWS_KEY)).toBeNull();
    expect(
      screen.getByPlaceholderText('manualLogging.searchPlaceholder')
    ).toHaveValue('');
    expect(ref.current?.getManualRows()[0]?.ingredient).toBeNull();
  });

  it('getManualName() returns the typed meal name; clear() empties it', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const ref = createRef<MealInputHandle>();
    render(
      <MealInput
        userId="test-user"
        ref={ref}
        onSubmit={() => {}}
        mode="manual"
      />
    );

    await user.type(
      screen.getByPlaceholderText('manualLogging.mealNameEmpty'),
      'Cơm gà'
    );
    expect(ref.current?.getManualName()).toBe('Cơm gà');

    act(() => ref.current?.clear());
    expect(ref.current?.getManualName()).toBe('');
  });

  it('on a phone or tablet, manual mode is one tap into the stacked sheets', () => {
    touch.sheet.mockReturnValue(true);
    render(
      <MealInput
        userId="test-user"
        onSubmit={() => {}}
        mode="manual"
        onManualSave={async () => {}}
      />
    );

    // No inline rows and no idle send button: the sheet owns Save.
    expect(
      screen.queryByPlaceholderText('manualLogging.searchPlaceholder')
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'sheetTitle' })
    ).toBeInTheDocument();
    touch.sheet.mockReturnValue(false);
  });

  describe('selectMode from outside the picker', () => {
    it('opens the manual sheet in one call on a phone or tablet', () => {
      touch.sheet.mockReturnValue(true);
      const ref = createRef<MealInputHandle>();
      render(<ModeSwitchingInput inputRef={ref} />);

      act(() => ref.current?.selectMode('manual'));

      expect(
        screen.getByRole('dialog', { name: 'title', hidden: true })
      ).toBeInTheDocument();
      expect(
        screen.queryByPlaceholderText('manualLogging.searchPlaceholder')
      ).not.toBeInTheDocument();
    });

    it('shows the inline manual rows on desktop without a sheet', () => {
      const ref = createRef<MealInputHandle>();
      render(<ModeSwitchingInput inputRef={ref} />);

      act(() => ref.current?.selectMode('manual'));

      expect(
        screen.getByPlaceholderText('manualLogging.searchPlaceholder')
      ).toBeVisible();
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });

    it('keeps the placed note and newer typing when returning to Instant', async () => {
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
      const ref = createRef<MealInputHandle>();
      render(<ModeSwitchingInput inputRef={ref} />);

      act(() => ref.current?.setText('chicken and rice'));
      await user.type(screen.getByRole('textbox'), ', 1 egg');
      act(() => ref.current?.selectMode('manual'));
      expect(screen.queryByRole('textbox', { name: 'placeholder' })).toBeNull();

      act(() => ref.current?.selectMode('normal'));

      expect(screen.getByRole('textbox')).toHaveValue(
        'chicken and rice, 1 egg'
      );
      expect(ref.current?.getText()).toBe('chicken and rice, 1 egg');
    });
  });
});

describe('MealInput controls', () => {
  const modeButton = () =>
    screen.getByRole('button', { name: 'modePicker.ariaLabel' });

  it.each(['open', 'barcodeScan'])(
    'keeps the focused empty field expanded through a press on %s',
    async (name) => {
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
      render(
        <MealInput
          userId="test-user"
          selectedDate="2026-09-08"
          onBarcodeSuccess={vi.fn()}
          onModeChange={vi.fn()}
          onSubmit={vi.fn()}
        />
      );
      const input = screen.getByRole('textbox');
      await user.click(input);
      const action = screen.getByRole('button', { name });
      expect(action).toHaveClass('size-11', 'bg-transparent');
      expect(action).not.toHaveClass('bg-kallo-track');
      expect(modeButton()).toHaveClass('bg-kallo-track');
      await user.pointer({ target: action, keys: '[MouseLeft>]' });
      expect(input).toHaveFocus();
      expect(
        screen.getByRole('button', { name: 'submit' })
      ).not.toHaveAttribute('inert');
      await user.pointer({ target: document.body, keys: '[/MouseLeft]' });
    }
  );

  it('keeps one field and one send control through focus, blur, edits and ref updates', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const ref = createRef<MealInputHandle>();
    render(<ModeSwitchingInput inputRef={ref} />);
    const input = screen.getByRole('textbox');
    const send = screen.getByRole('button', { name: 'submit' });
    const name = () => screen.queryByRole('button', { name: 'mode.normal' });

    expect(input).toHaveAttribute('placeholder', 'composerPlaceholder');
    expect(modeButton()).toHaveAttribute('aria-description', 'mode.normal');
    expect(send).toHaveAttribute('inert');
    expect(name()).toBeNull();
    await user.click(input);
    expect(name()).not.toBeNull();
    expect(send).toBeDisabled();
    expect(send).not.toHaveAttribute('inert');
    await user.click(document.body);
    expect(name()).toBeNull();
    expect(send).toHaveAttribute('inert');

    await user.type(input, 'phở bò');
    await user.click(document.body);
    expect(name()).not.toBeNull();
    expect(send).toBeEnabled();
    act(() => ref.current?.clear());
    expect(send).toHaveAttribute('inert');
    act(() => ref.current?.setText('bánh mì'));
    expect(send).toBeEnabled();
    expect(ref.current?.getTextarea()).toBe(input);
    expect(input).toHaveValue('bánh mì');
  });

  it('leaves focus and the caret in the field while choosing a mode, and shows the example only when expanded', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const ref = createRef<MealInputHandle>();
    render(<ModeSwitchingInput inputRef={ref} />);
    const input = screen.getByRole('textbox') as HTMLTextAreaElement;
    await user.type(input, 'cơm và cá');
    input.setSelectionRange(3, 3);
    await user.click(screen.getByRole('button', { name: 'mode.normal' }));
    expect(input).toHaveFocus();
    await user.click(within(screen.getByRole('menu')).getByText('mode.cheat'));
    expect(input).toHaveFocus();
    await user.click(screen.getByText('cheatIntensity.medium'));
    expect(input).toHaveFocus();
    expect(input.selectionStart).toBe(3);
    expect(input).toHaveValue('cơm và cá');
    expect(input).toHaveAttribute('placeholder', 'cheatPlaceholder');
    expect(ref.current?.getTextarea()).toBe(input);
    await user.clear(input);
    await user.click(document.body);
    expect(input).toHaveAttribute('placeholder', 'composerPlaceholder');
    expect(modeButton()).toHaveAttribute(
      'aria-description',
      'mode.cheat cheatIntensity.medium'
    );
  });

  it('keeps the scan menu and camera on one dialog and the selected date', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const onBarcodeSuccess = vi.fn();
    const onModeChange = vi.fn();
    const date = '2026-09-08';
    render(
      <MealInput
        userId="test-user"
        selectedDate={date}
        onBarcodeSuccess={onBarcodeSuccess}
        onModeChange={onModeChange}
        onSubmit={vi.fn()}
      />
    );
    await user.click(screen.getByRole('button', { name: 'barcodeScan' }));
    await user.click(screen.getByRole('button', { name: date }));
    expect(onBarcodeSuccess).toHaveBeenCalledOnce();
    expect(screen.queryByText(date)).toBeNull();
    await user.click(modeButton());
    const menu = screen.getByRole('menu');
    expect(
      within(menu)
        .getAllByRole('menuitemradio')
        .map((row) => row.textContent)
    ).toEqual([
      'mode.normalmode.normalDescription',
      'mode.cheatmode.cheatDescription',
      'mode.manualmode.manualDescription',
    ]);
    await user.click(within(menu).getByText('mode.barcode'));
    expect(screen.queryByRole('menu')).toBeNull();
    await user.click(screen.getByRole('button', { name: date }));
    expect(onBarcodeSuccess).toHaveBeenCalledTimes(2);
    expect(onModeChange).not.toHaveBeenCalled();
  });

  it('shows Stop during analysis, then enables Send for staged content without text', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const props = {
      userId: 'test-user',
      onSubmit: vi.fn(),
      onCancel: vi.fn(),
      onModeChange: vi.fn(),
      selectedDate: '2026-09-08',
      onBarcodeSuccess: vi.fn(),
    };
    const view = render(<MealInput {...props} disabled />);
    expect(screen.getByRole('textbox')).toBeDisabled();
    expect(modeButton()).toBeDisabled();
    expect(screen.queryByRole('button', { name: 'barcodeScan' })).toBeNull();
    await user.click(screen.getByRole('button', { name: 'stopAnalyzing' }));
    expect(props.onCancel).toHaveBeenCalledOnce();
    expect(props.onSubmit).not.toHaveBeenCalled();
    view.rerender(<MealInput {...props} hasExternalContent />);
    const send = screen.getByRole('button', { name: 'submit' });
    expect(send).not.toHaveAttribute('inert');
    await user.click(send);
    expect(props.onSubmit).toHaveBeenCalledOnce();
  });

  it('lets composition, Shift+Enter and the relog picker handle Enter before normal submit', () => {
    const onSubmit = vi.fn();
    const onTextareaKeyDown = vi.fn(() => false);
    render(
      <MealInput
        userId="test-user"
        onSubmit={onSubmit}
        onTextareaKeyDown={onTextareaKeyDown}
      />
    );
    const input = screen.getByRole('textbox');
    fireEvent.change(input, { target: { value: 'bún bò' } });
    fireEvent.keyDown(input, { key: 'Enter', keyCode: 229 });
    expect(onTextareaKeyDown).not.toHaveBeenCalled();
    fireEvent.keyDown(input, { key: 'Enter', shiftKey: true });
    onTextareaKeyDown.mockReturnValueOnce(true);
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(onSubmit).not.toHaveBeenCalled();
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(onSubmit).toHaveBeenCalledOnce();
  });
});
