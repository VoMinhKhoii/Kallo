import { act, fireEvent, render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { ResponsiveModal } from '@/components/shared/responsive-modal';
import { InviteLinkSection } from '../invite-link-section';

const mutate = vi.fn();
vi.mock('@/hooks/ui/use-mobile', () => ({ useIsMobile: () => false }));
vi.mock('@/hooks/profile/use-profile', () => ({
  useMyProfile: () => ({ data: { handle: 'an01' } }),
  useSaveProfile: () => ({ mutate, isPending: false }),
}));

it('keeps the handle open during composition and after a newer edit', () => {
  const onOpenChange = vi.fn();
  render(
    <ResponsiveModal open onOpenChange={onOpenChange} title="Invite">
      <InviteLinkSection />
    </ResponsiveModal>
  );
  fireEvent.click(screen.getByRole('button', { name: 'editLink' }));
  const field = screen.getByRole('textbox', { name: 'editTitle' });
  fireEvent.change(field, { target: { value: 'minh' } });
  fireEvent.keyDown(field, { key: 'Enter', isComposing: true });
  fireEvent.keyDown(field, { key: 'Escape', isComposing: true });
  fireEvent.keyDown(field, { key: 'Enter', keyCode: 229 });
  fireEvent.keyDown(field, { key: 'Escape', keyCode: 229 });
  expect(mutate).not.toHaveBeenCalled();
  expect(onOpenChange).not.toHaveBeenCalled();
  expect(field).toBeInTheDocument();
  fireEvent.keyDown(field, { key: 'Enter' });
  expect(mutate).toHaveBeenCalledWith({ handle: 'minh' }, expect.any(Object));
  fireEvent.change(field, { target: { value: 'minhanh' } });
  act(() => mutate.mock.lastCall?.[1].onSuccess());
  expect(screen.getByRole('textbox', { name: 'editTitle' })).toHaveValue(
    'minhanh'
  );
});
