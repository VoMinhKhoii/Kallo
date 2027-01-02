// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
import { InviteLinkRow } from '../invite-link-row';

const link = vi.hoisted(() => ({
  data: undefined as { code: string; expiresAt: string } | undefined,
}));
vi.mock('@/hooks/social/circle/use-invites', () => ({
  useFriendLink: () => link,
}));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

it('copies the short link and never a username', async () => {
  const { container, rerender } = render(<InviteLinkRow />);
  expect(container).toBeEmptyDOMElement();

  link.data = { code: '7kq2mxp9wb', expiresAt: '2027-01-09T05:00:00.000Z' };
  rerender(<InviteLinkRow />);
  expect(screen.getByText(/\/i\/7kq2mxp9wb$/)).toBeVisible();
  const user = userEvent.setup();
  const write = vi.spyOn(navigator.clipboard, 'writeText');
  await user.click(screen.getByRole('button', { name: 'linkCopy' }));
  expect(write).toHaveBeenCalledWith(
    `${window.location.origin}/i/7kq2mxp9wb`
  );
});
