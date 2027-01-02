// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { PersistedMeal } from '@/lib/actions/meals/types';
import { PersistedMealCard } from '../persisted-meal-card';
import { RefineField } from '../refine-field';

// The action bar asks the app-wide premium provider, which this test does not
// mount. Unlocked — the gate itself is tested elsewhere.
vi.mock('@/components/billing/premium-guard-provider', () => ({
  usePremiumGuard: () => ({
    locked: () => false,
    requirePremium: () => true,
    openPaywall: vi.fn(),
  }),
}));

function renderCard(meal: PersistedMeal, onDelete?: () => void) {
  const queryClient = new QueryClient();
  return render(
    <QueryClientProvider client={queryClient}>
      <PersistedMealCard meal={meal} onDelete={onDelete} />
    </QueryClientProvider>
  );
}

const mealWithUnknownMacros: PersistedMeal = {
  id: 'meal-1',
  rawInput: 'Phở bò',
  mealSlot: 'lunch',
  confidenceOverall: 'high',
  loggedAt: '2026-04-06T12:00:00.000Z',
  nutrition: {
    caloriesKcal: null,
    proteinG: null,
    carbohydrateG: null,
    fatG: null,
    fiberG: 4,
    sodiumMg: 240,
    calciumMg: null,
    ironMg: null,
    magnesiumMg: null,
    phosphorusMg: null,
    potassiumMg: null,
    zincMg: null,
    copperMcg: null,
    manganeseMg: null,
    betaCaroteneMcg: null,
    vitaminAMcg: null,
    vitaminDMcg: null,
    vitaminEMg: null,
    vitaminKMcg: null,
    vitaminCMg: null,
    vitaminB1Mg: null,
    vitaminB2Mg: null,
    vitaminPpMg: null,
    vitaminB5Mg: null,
    vitaminB6Mg: null,
    vitaminB9Mcg: null,
    vitaminB12Mcg: null,
    vitaminHMcg: null,
  },
  mealItemGroups: [
    {
      name: 'Phở bò',
      order: 0,
      nutrition: {
        caloriesKcal: null,
        proteinG: null,
        carbohydrateG: null,
        fatG: null,
        fiberG: 4,
        sodiumMg: 240,
        calciumMg: null,
        ironMg: null,
        magnesiumMg: null,
        phosphorusMg: null,
        potassiumMg: null,
        zincMg: null,
        copperMcg: null,
        manganeseMg: null,
        betaCaroteneMcg: null,
        vitaminAMcg: null,
        vitaminDMcg: null,
        vitaminEMg: null,
        vitaminKMcg: null,
        vitaminCMg: null,
        vitaminB1Mg: null,
        vitaminB2Mg: null,
        vitaminPpMg: null,
        vitaminB5Mg: null,
        vitaminB6Mg: null,
        vitaminB9Mcg: null,
        vitaminB12Mcg: null,
        vitaminHMcg: null,
      },
      ingredients: [],
    },
  ],
  entryMode: 'precise',
  alcoholG: null,
  cheatSliders: null,
  share: null,
};

describe('PersistedMealCard', () => {
  it('uses the composer outline on regular cards and only the tan inset on cheat meals', () => {
    const regular = renderCard(mealWithUnknownMacros);
    const surface = regular.container.querySelector('article .bg-card');
    expect(surface).toHaveClass('shadow-xs', 'ring-1', 'ring-kallo-border/60');
    expect(surface).not.toHaveClass('inset-ring');
    regular.unmount();

    const cheat = renderCard({ ...mealWithUnknownMacros, entryMode: 'cheat' });
    const estimate = cheat.container.querySelector('article .bg-card');
    expect(estimate).toHaveClass('inset-ring', 'inset-ring-kallo-accent/58');
    expect(estimate).not.toHaveClass('ring-1');
    expect(estimate).not.toHaveClass('shadow-xs');
  });

  it('keeps the precise meal until removal is confirmed in the shared menu', async () => {
    const user = userEvent.setup();
    const onDelete = vi.fn();
    renderCard(mealWithUnknownMacros, onDelete);
    for (const choice of ['cancel', 'remove']) {
      fireEvent.contextMenu(screen.getByText(/P N\/A/));
      await user.click(await screen.findByRole('menuitem', { name: 'remove' }));
      expect(onDelete).not.toHaveBeenCalled();
      await user.click(await screen.findByRole('button', { name: choice }));
    }
    expect(onDelete).toHaveBeenCalledTimes(1);
  });

  it('suppresses the follow-up tap only when a hold opened the menu', async () => {
    renderCard(mealWithUnknownMacros, vi.fn());
    const toggle = screen.getByRole('button', { name: 'toggleDetails' });
    expect(fireEvent.touchEnd(toggle)).toBe(true);
    fireEvent.contextMenu(toggle);
    await screen.findByRole('menuitem', { name: 'remove' });
    expect(fireEvent.touchEnd(toggle)).toBe(false);
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
  });

  it('rounds expanded dishes to the same calories as the saved legend', async () => {
    const user = userEvent.setup();
    const meal = mealWithUnknownMacros;
    const dish = meal.mealItemGroups[0];
    renderCard({
      ...meal,
      nutrition: { ...meal.nutrition, caloriesKcal: 201 },
      mealItemGroups: ['Soup', 'Rice'].map((name) => ({
        ...dish,
        name,
        order: 0,
        nutrition: { ...dish.nutrition, caloriesKcal: 100.4 },
      })),
    });
    await user.click(screen.getByRole('button', { name: 'toggleDetails' }));
    await waitFor(() => expect(screen.getByText('Soup')).toBeVisible());
    expect(screen.getByText('Rice')).toBeVisible();
    expect(await screen.findByText('101 kcal')).toBeVisible();
    expect(screen.getByText('100 kcal')).toBeVisible();
    expect(screen.getByText('201 kcal')).toBeVisible();
  });

  it('lets the IME finish a correction before submitting it', () => {
    const onRefine = vi.fn();
    render(<RefineField meal={mealWithUnknownMacros} onRefine={onRefine} />);
    const field = screen.getByRole('textbox');
    fireEvent.change(field, { target: { value: 'thêm bò' } });
    fireEvent.keyDown(field, { key: 'Enter', isComposing: true });
    fireEvent.keyDown(field, { key: 'Enter', keyCode: 229 });
    expect(onRefine).not.toHaveBeenCalled();
    fireEvent.keyDown(field, { key: 'Enter' });
    expect(onRefine).toHaveBeenCalledExactlyOnceWith('thêm bò');
  });

  it('keeps the macro bar and one calorie total when a dish opens', async () => {
    const user = userEvent.setup();
    const { container } = renderCard({
      ...mealWithUnknownMacros,
      nutrition: {
        ...mealWithUnknownMacros.nutrition,
        caloriesKcal: 540,
        proteinG: 32,
        carbohydrateG: 67,
        fatG: 16,
      },
    });
    expect(screen.getByText('P 32g')).toBeInTheDocument();
    expect(screen.getByText('C 67g')).toBeInTheDocument();
    expect(screen.getByText('F 16g')).toBeInTheDocument();
    const bar = container
      .querySelector('[style*="--kallo-chart-protein"]')
      ?.closest('span[style]');
    expect(bar).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'toggleDetails' }));
    expect(screen.getByText('540 kcal')).toBeInTheDocument();
    expect(screen.queryByText('total')).toBeNull();
    expect(bar).toBeInTheDocument();
  });

  it('renders unknown persisted macros as N/A instead of zero', async () => {
    const user = userEvent.setup();
    renderCard(mealWithUnknownMacros);

    expect(screen.getByText(/P N\/A/)).toBeInTheDocument();
    expect(screen.getAllByText('N/A').length).toBeGreaterThan(0);
    expect(screen.queryByText('0 kcal')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'toggleDetails' }));

    expect(screen.getAllByText(/P:N\/A/).length).toBeGreaterThan(0);
  });
});
