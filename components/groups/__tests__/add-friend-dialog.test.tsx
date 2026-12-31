// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { requirePremium } = vi.hoisted(() => ({ requirePremium: vi.fn() }));

vi.mock('@/components/billing/premium-guard-provider', () => ({
  usePremiumGuard: () => ({ requirePremium }),
}));
vi.mock('@/components/shared/responsive-modal', () => ({
  ResponsiveModal: ({
    open,
    children,
  }: React.PropsWithChildren<{ open: boolean }>) =>
    open ? <div role="dialog">{children}</div> : null,
}));
vi.mock('../invite/circle-list', () => ({ CircleList: () => null }));
vi.mock('../invite/invite-link-section', () => ({
  InviteLinkSection: () => null,
}));
vi.mock('../invite/create-group-form', () => ({
  CreateGroupForm: () => <p>group form</p>,
}));

import { CircleAddMenu } from '../circle-add-menu';

describe('the Create group menu action', () => {
  beforeEach(() => vi.clearAllMocks());

  async function choose() {
    const user = userEvent.setup();
    render(<CircleAddMenu />);
    await user.click(screen.getByRole('button', { name: 'addFriend' }));
    expect(screen.queryByText('premium.chip')).not.toBeInTheDocument();
    await user.click(
      await screen.findByRole('menuitem', { name: 'createGroup' })
    );
  }

  it('sends a locked account to the paywall once without opening the form', async () => {
    requirePremium.mockReturnValue(false);
    await choose();
    expect(requirePremium.mock.calls).toEqual([['unlimited_circle']]);
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('opens the group form directly for an account that has it', async () => {
    requirePremium.mockReturnValue(true);
    await choose();
    expect(requirePremium.mock.calls).toEqual([['unlimited_circle']]);
    expect(screen.getByText('group form')).toBeVisible();
    expect(screen.queryByRole('tablist')).toBeNull();
  });
});
