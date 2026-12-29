// @vitest-environment jsdom
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { toast } from 'sonner';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { IngredientSearchResult } from '@/lib/domain/logging/manual-logging';
import {
  ManualSaveBusyError,
  SaveNotSentError,
} from '@/lib/domain/meals/save/manual-save-attempt';
import { ManualMealSheet } from '../manual-meal-sheet';
import type { ManualSheetState } from '../use-manual-sheet';

vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn() } }));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

const rice: IngredientSearchResult = {
  id: 'fct-rice',
  namePrimary: 'Cơm trắng',
  nameEn: null,
  nameAlt: null,
  state: 'cooked',
  similarity: 1,
  per100g: { caloriesKcal: 130, proteinG: 2.7, carbohydrateG: 28, fatG: 0.3 },
};

const meal = {
  items: [{ id: 'row-1', ingredient: rice, grams: 150 }],
  name: '',
  setName: () => {},
  totals: { caloriesKcal: 195, proteinG: 4, carbohydrateG: 42, fatG: 0.5 },
  full: false,
  add: () => {},
  update: () => {},
  remove: () => {},
  itemFor: () => null,
} as unknown as ManualSheetState;

function renderSheet(
  onSave: (name: string) => Promise<void>,
  onOpenChange = vi.fn()
) {
  const view = render(
    <ManualMealSheet
      open
      onOpenChange={onOpenChange}
      meal={meal}
      onSave={onSave}
    />
  );
  const reopen = () => {
    view.rerender(
      <ManualMealSheet
        open={false}
        onOpenChange={onOpenChange}
        meal={meal}
        onSave={onSave}
      />
    );
    view.rerender(
      <ManualMealSheet
        open
        onOpenChange={onOpenChange}
        meal={meal}
        onSave={onSave}
      />
    );
  };
  return { onOpenChange, reopen };
}

const save = () =>
  fireEvent.click(screen.getByRole('button', { name: 'save', hidden: true }));
const notice = () => screen.getByRole('status', { hidden: true });

describe('the phone manual sheet — an unconfirmed save', () => {
  it('says the meal is still here right above Save and keeps the sheet open', async () => {
    const { onOpenChange } = renderSheet(async () => {
      throw new Error('lost');
    });
    expect(notice()).toBeEmptyDOMElement();
    save();
    await waitFor(() => expect(notice()).toHaveTextContent('saveUnconfirmed'));
    expect(notice()).toHaveClass('text-kallo-error');
    expect(notice().nextElementSibling).toBe(
      screen.getByRole('button', { name: 'save', hidden: true })
    );
    expect(onOpenChange).not.toHaveBeenCalled();
    expect(toast.error).toHaveBeenCalledTimes(1);
    expect(toast.error).toHaveBeenCalledWith('saveUnconfirmedToast');
  });

  it('clears the notice on retry and closes once the retry saves', async () => {
    let attempt = 0;
    const retry = Promise.withResolvers<void>();
    const { onOpenChange } = renderSheet(() => {
      attempt += 1;
      return attempt === 1 ? Promise.reject(new Error('lost')) : retry.promise;
    });
    save();
    await waitFor(() => expect(notice()).toHaveTextContent('saveUnconfirmed'));
    save();
    await waitFor(() => expect(notice()).toBeEmptyDOMElement());
    retry.resolve();
    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
  });

  it('starts a new draft without the old notice', async () => {
    const { reopen } = renderSheet(async () => {
      throw new Error('lost');
    });
    save();
    await waitFor(() => expect(notice()).toHaveTextContent('saveUnconfirmed'));
    reopen();
    expect(notice()).toBeEmptyDOMElement();
  });

  it('never calls a save that was not sent unconfirmed', async () => {
    const { onOpenChange } = renderSheet(async () => {
      throw new SaveNotSentError(new Error('cancelled'));
    });
    save();
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith('saveError'));
    expect(toast.error).toHaveBeenCalledTimes(1);
    expect(notice()).toBeEmptyDOMElement();
    expect(onOpenChange).not.toHaveBeenCalled();
  });

  it('shows nothing when the tap only met a save already out', async () => {
    const onSave = vi.fn(async () => {
      throw new ManualSaveBusyError();
    });
    renderSheet(onSave);
    save();
    await waitFor(() => expect(onSave).toHaveBeenCalled());
    await Promise.resolve();
    expect(notice()).toBeEmptyDOMElement();
    expect(toast.error).not.toHaveBeenCalled();
  });
});
