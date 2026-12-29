// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { PersistedMeal } from '@/lib/actions/meals/types';
import { CheatMealCard } from '../cheat-meal-card';

// Cheat meals had no action row at all, which quietly meant two things: no way
// to offer one to a friend, and — because every cheat meal is auto-shared to
// the circle on save — no way to see or undo that share either.

const { mockLocked, mockRequirePremium } = vi.hoisted(() => ({
  mockLocked: vi.fn((_feature: string) => false),
  mockRequirePremium: vi.fn(() => true),
}));

vi.mock('@/components/billing/premium-guard-provider', () => ({
  usePremiumGuard: () => ({
    locked: mockLocked,
    requirePremium: mockRequirePremium,
  }),
}));
vi.mock('@/components/billing/premium-dot', () => ({
  PremiumDot: () => <span data-testid="premium-dot" />,
}));
vi.mock('@/components/groups/share-meal-dialog', () => ({
  ShareMealDialog: ({
    copyOnly,
    trigger,
  }: {
    copyOnly?: boolean;
    trigger: React.ReactNode;
  }) => (
    <div data-copyonly={String(Boolean(copyOnly))} data-testid="share-dialog">
      {trigger}
    </div>
  ),
}));
vi.mock('@/components/logging/feed/persisted/share-buttons', () => ({
  ShareToCircleButton: () => <button type="button">shareToCircle</button>,
}));

import { CheatMealActions } from '@/components/logging/feed/cheat/cheat-meal-actions';

const sliders = {
  spec: { sliders: [], mealSlot: null, confidence: 'medium' },
  levels: { protein: 8 },
};

function cheatMeal(overrides: Partial<PersistedMeal> = {}) {
  return {
    id: 'c2aade11-be2d-4aa0-8d8f-8ddbdf502c33',
    rawInput: 'Buffet nướng',
    loggedAt: '2026-08-11T12:15:00.000Z',
    entryMode: 'cheat',
    nutrition: { caloriesKcal: 1400 },
    cheatSliders: sliders,
    share: { shareId: 'share-1', visibility: 'circle' },
    ...overrides,
  } as unknown as PersistedMeal;
}

describe('CheatMealActions', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockLocked.mockReturnValue(false);
  });

  it('offers the circle toggle, which the cheat card never had', () => {
    render(<CheatMealActions meal={cheatMeal()} />);

    expect(
      screen.getByRole('button', { name: 'shareToCircle' })
    ).toBeInTheDocument();
  });

  it('shares with friends as a copy only', () => {
    render(<CheatMealActions meal={cheatMeal()} />);

    // Slider positions are not a dish that halves, so the dialog must not
    // offer the split tab at all.
    expect(screen.getByTestId('share-dialog')).toHaveAttribute(
      'data-copyonly',
      'true'
    );
  });

  it('hides the friend share when the slider data is gone', () => {
    // Reopening those sliders is the whole mechanism — the server refuses
    // without them, so do not offer an action that can only fail.
    render(<CheatMealActions meal={cheatMeal({ cheatSliders: null })} />);

    expect(screen.queryByTestId('share-dialog')).not.toBeInTheDocument();
  });

  it('marks the share behind the paywall instead of opening a doomed picker', () => {
    mockLocked.mockImplementation(
      (feature: string) => feature === 'copy_split'
    );
    render(<CheatMealActions meal={cheatMeal()} />);

    expect(screen.getByTestId('premium-dot')).toBeInTheDocument();
    // No dialog mounted at all: a picker whose only outcome is a 402 is worse
    // than no picker.
    expect(screen.queryByTestId('share-dialog')).not.toBeInTheDocument();
  });
});

describe('CheatMealCard', () => {
  it('offers only removal on the card and via the keyboard menu, with confirmation', async () => {
    const user = userEvent.setup();
    const onDelete = vi.fn();
    render(<CheatMealCard meal={cheatMeal()} onDelete={onDelete} />);
    expect(screen.queryByRole('button', { name: 'remove' })).toBeNull();
    fireEvent.contextMenu(screen.getByText(/P N\/A/));
    await user.click(await screen.findByRole('menuitem', { name: 'remove' }));
    await user.click(await screen.findByRole('button', { name: 'cancel' }));
    expect(onDelete).not.toHaveBeenCalled();
    screen.getByRole('button', { name: 'moreOptions' }).focus();
    await user.keyboard('{Enter}');
    expect(await screen.findAllByRole('menuitem')).toHaveLength(1);
    await user.click(screen.getByRole('menuitem', { name: 'remove' }));
    expect(onDelete).not.toHaveBeenCalled();
    await user.click(await screen.findByRole('button', { name: 'remove' }));
    expect(onDelete).toHaveBeenCalledTimes(1);
  });

  it('keeps the saved estimate visible while disclosing the selected portion', async () => {
    const user = userEvent.setup();
    const meal = cheatMeal({ alcoholG: 28 });
    meal.cheatSliders = {
      ...sliders,
      spec: {
        ...sliders.spec,
        sliders: [
          {
            key: 'protein',
            label: 'Thịt',
            defaultLevel: 2,
            anchors: [
              { level: 2, label: 'Một ít' },
              { level: 8, label: 'Hai đĩa' },
            ],
          },
        ],
      },
    } as PersistedMeal['cheatSliders'];
    render(<CheatMealCard meal={meal} />);
    expect(screen.queryByText('Hai đĩa')).toBeNull();
    expect(screen.queryByText('alcohol')).toBeNull();
    expect(screen.getByRole('article', { name: 'badge' })).toBeInTheDocument();
    expect(screen.queryByText('badge')).toBeNull();
    expect(screen.getAllByText('Buffet nướng')).toHaveLength(2);
    await user.click(screen.getByRole('button', { name: 'toggleDetails' }));
    await waitFor(() => expect(screen.getByText('Hai đĩa')).toBeVisible());
    expect(screen.getByText('≈ 1,400 kcal')).toBeVisible();
    expect(screen.getByText('alcohol')).toBeVisible();
    expect(screen.getByText('28g')).toBeVisible();
  });

  it('keeps alcohol accessible when slider data is missing', async () => {
    const user = userEvent.setup();
    render(
      <CheatMealCard meal={cheatMeal({ cheatSliders: null, alcoholG: 18 })} />
    );
    await user.click(screen.getByRole('button', { name: 'toggleDetails' }));
    expect(screen.getByText('18g')).toBeInTheDocument();
  });

  it('hides unavailable menus and empty disclosures for read-only legacy meals', () => {
    render(<CheatMealCard meal={cheatMeal({ cheatSliders: null })} />);
    expect(screen.queryByRole('button', { name: 'moreOptions' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'toggleDetails' })).toBeNull();
  });
});
