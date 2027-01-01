// @vitest-environment jsdom
import { act, fireEvent, render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { FeatureKey } from '@/lib/domain/billing/entitlement/features';

const mocks = vi.hoisted(() => ({
  locked: vi.fn(),
  requirePremium: vi.fn(),
}));

vi.mock('@/components/billing/premium-guard-provider', () => ({
  usePremiumGuard: () => ({
    locked: mocks.locked,
    requirePremium: mocks.requirePremium,
    openPaywall: vi.fn(),
  }),
}));

// The real dialog fans out a friends query; this suite only needs to know
// whether the bar mounted it at all.
vi.mock('@/components/groups/share-meal-dialog', () => ({
  ShareMealDialog: ({ trigger }: { trigger: React.ReactNode }) => (
    <div data-testid="share-dialog">{trigger}</div>
  ),
}));

vi.mock('@/components/logging/feed/persisted/share-buttons', () => ({
  ShareToCircleButton: () => <div data-testid="share-to-circle" />,
}));

import { Pencil, Trash2 } from 'lucide-react';
import type { MealCardMenuItem } from '@/components/logging/feed/meal-edit/meal-card-menu-button';
import { MealCardActionBar } from '../meal-card-action-bar';

function renderBar(
  onLogAgain?: () => void,
  menuItems: MealCardMenuItem[] = []
) {
  return render(
    <MealCardActionBar
      onLogAgain={onLogAgain}
      canShare
      isRefineOpen={false}
      mealId="meal-1"
      mealName="Bánh mì thịt nướng"
      menuItems={menuItems}
      share={null}
      totalKcal={1040}
    />
  );
}

describe('MealCardActionBar — copy/split entry point', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.requirePremium.mockReturnValue(false);
  });

  it('opens the share dialog when copy_split is unlocked', () => {
    mocks.locked.mockReturnValue(false);
    renderBar();

    expect(screen.getByTestId('share-dialog')).toBeInTheDocument();
  });

  it('routes a locked share click to the paywall without a marker', async () => {
    const user = userEvent.setup();
    mocks.locked.mockImplementation((feature: FeatureKey) => {
      return feature === 'copy_split';
    });
    renderBar();

    // The dialog is not mounted at all — a locked click must not open a
    // picker that can only end in a 402.
    expect(screen.queryByText('premium.chip')).toBeNull();
    expect(screen.queryByTestId('share-dialog')).toBeNull();

    await user.click(screen.getByRole('button', { name: 'shareWithFriends' }));
    expect(mocks.requirePremium).toHaveBeenCalledWith('copy_split');
  });

  it('locks only the tapped Log again until the copy is confirmed', async () => {
    mocks.locked.mockReturnValue(false);
    const copy = Promise.withResolvers<void>();
    const logAgain = vi.fn(() => copy.promise);
    renderBar(logAgain);
    renderBar(vi.fn());
    const [pressed, other] = screen.getAllByRole('button', {
      name: 'logAgain',
    });
    fireEvent.click(pressed);
    fireEvent.click(pressed);
    expect(logAgain).toHaveBeenCalledTimes(1);
    expect(pressed).toBeDisabled();
    expect(pressed).toHaveAttribute('aria-busy', 'true');
    expect(other).toBeEnabled();
    expect(other).toHaveAttribute('aria-busy', 'false');
    await act(async () => copy.resolve());
    expect(pressed).toBeEnabled();
    expect(pressed).toHaveAttribute('aria-busy', 'false');
  });
});

describe('MealCardActionBar — the ⋯ menu', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.locked.mockReturnValue(false);
  });

  it('carries Edit and Remove instead of icons of their own', async () => {
    const user = userEvent.setup();
    const edit = vi.fn();
    const remove = vi.fn();
    renderBar(undefined, [
      { label: 'Edit', icon: Pencil, onSelect: edit },
      { label: 'Remove', icon: Trash2, onSelect: remove, danger: true },
    ]);

    expect(screen.queryByRole('button', { name: 'editAmounts' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'remove' })).toBeNull();

    await user.click(screen.getByRole('button', { name: 'moreOptions' }));
    await user.click(await screen.findByRole('menuitem', { name: 'Edit' }));
    expect(edit).toHaveBeenCalledOnce();

    await user.click(screen.getByRole('button', { name: 'moreOptions' }));
    await user.click(await screen.findByRole('menuitem', { name: 'Remove' }));
    expect(remove).toHaveBeenCalledOnce();
  });

  it('draws no ⋯ when there is nothing to put in it', () => {
    renderBar();
    expect(screen.queryByRole('button', { name: 'moreOptions' })).toBeNull();
  });
});
