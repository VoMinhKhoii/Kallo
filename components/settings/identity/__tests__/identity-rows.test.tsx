// @vitest-environment jsdom
import { act, fireEvent, render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { IdentityRows } from '../identity-rows';

const mutate = vi.fn();
vi.mock('@/hooks/profile/use-profile', () => ({
  useMyProfile: () => ({
    data: { userId: 'u1', displayName: 'An', handle: 'an01' },
  }),
  useRenameProfile: () => ({ mutate, isPending: false }),
}));
vi.mock('../avatar-field', () => ({ AvatarField: () => null }));
vi.mock('../invite-link-row', () => ({ InviteLinkRow: () => null }));

it('lets the IME commit a name and retains later edits on save', () => {
  render(<IdentityRows userId="u1" />);
  const field = screen.getByRole('textbox');
  fireEvent.change(field, { target: { value: 'Minh' } });
  expect(fireEvent.keyDown(field, { key: 'Enter', isComposing: true })).toBe(
    true
  );
  expect(fireEvent.keyDown(field, { key: 'Enter', keyCode: 229 })).toBe(true);
  expect(mutate).not.toHaveBeenCalled();
  fireEvent.keyDown(field, { key: 'Enter' });
  expect(mutate).toHaveBeenCalledWith('Minh', expect.any(Object));
  fireEvent.change(field, { target: { value: 'Minh Anh' } });
  act(() => mutate.mock.lastCall?.[1].onSuccess());
  expect(field).toHaveValue('Minh Anh');
});
