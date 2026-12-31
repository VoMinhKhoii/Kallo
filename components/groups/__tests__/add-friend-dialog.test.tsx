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

import { AddFriendDialog } from '../add-friend-dialog';

describe('AddFriendDialog — the Create group tab', () => {
  beforeEach(() => vi.clearAllMocks());

  it('sends a locked account to the paywall once and closes', async () => {
    requirePremium.mockReturnValue(false);
    const onOpenChange = vi.fn();
    render(<AddFriendDialog open onOpenChange={onOpenChange} />);

    await userEvent.click(screen.getByRole('tab', { name: 'tabCreateGroup' }));

    expect(requirePremium.mock.calls).toEqual([['unlimited_circle']]);
    expect(onOpenChange.mock.calls).toEqual([[false]]);
    expect(screen.getByRole('tab', { name: 'tabAddFriend' })).toHaveAttribute(
      'aria-selected',
      'true'
    );
  });

  it('opens for an account that has it', async () => {
    requirePremium.mockReturnValue(true);
    render(<AddFriendDialog open onOpenChange={vi.fn()} />);

    await userEvent.click(screen.getByRole('tab', { name: 'tabCreateGroup' }));

    expect(screen.getByRole('tab', { name: 'tabCreateGroup' })).toHaveAttribute(
      'aria-selected',
      'true'
    );
  });
});
