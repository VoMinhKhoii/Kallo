// @vitest-environment jsdom
import { act, fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ResponsiveModal } from '@/components/shared/responsive-modal';
import { InviteLinkSection } from '../invite-link-section';

const rename = vi.fn();
const refetch = vi.fn();
const toastError = vi.fn();
const toastSuccess = vi.fn();
const profileQuery = {
  data: { handle: 'an01' } as
    { handle: string; displayName?: string | null } | undefined,
  isError: false,
  isFetching: false,
  refetch,
};

const linkQuery = {
  data: { code: '7kq2mxp9wb', expiresAt: '2030-05-23T12:00:00.000Z' } as
    { code: string; expiresAt: string } | undefined,
  isError: false,
  isFetching: false,
  refetch: vi.fn(),
};

vi.mock('@/hooks/social/circle/use-invites', () => ({
  useFriendLink: () => linkQuery,
}));
vi.mock('sonner', () => ({
  toast: {
    error: (...args: unknown[]) => toastError(...args),
    success: (...args: unknown[]) => toastSuccess(...args),
  },
}));
vi.mock('@/hooks/ui/use-mobile', () => ({ useIsMobile: () => false }));
vi.mock('@/hooks/profile/use-profile', () => ({
  useMyProfile: () => profileQuery,
  useRenameProfile: () => ({ mutate: rename, isPending: false }),
}));

beforeEach(() => {
  rename.mockReset();
  refetch.mockReset();
  toastError.mockReset();
  toastSuccess.mockReset();
  profileQuery.data = { handle: 'an01' };
  profileQuery.isError = false;
  profileQuery.isFetching = false;
});

function renderSection() {
  return render(
    <ResponsiveModal open onOpenChange={vi.fn()} title="Invite">
      <InviteLinkSection />
    </ResponsiveModal>
  );
}

it('edits the display name and leaves the link alone', () => {
  profileQuery.data = { handle: 'an01', displayName: 'Trà' };
  const { rerender } = renderSection();
  fireEvent.click(screen.getByRole('button', { name: 'appearEdit' }));
  const field = screen.getByRole('textbox', { name: 'appearTitle' });
  expect(field).toHaveFocus();
  expect(field).toHaveValue('Trà');
  fireEvent.change(field, { target: { value: '  Trà xanh  ' } });
  fireEvent.keyDown(field, { key: 'Enter', isComposing: true });
  expect(rename).not.toHaveBeenCalled();
  fireEvent.keyDown(field, { key: 'Enter' });
  expect(rename).toHaveBeenCalledWith('Trà xanh', expect.any(Object));
  act(() => rename.mock.lastCall?.[1].onError(new Error('offline')));
  expect(screen.getByText('appearError')).toBeVisible();
  expect(field).toHaveValue('  Trà xanh  ');
  fireEvent.click(screen.getByRole('button', { name: 'save' }));
  profileQuery.data = { handle: 'an01', displayName: 'Trà xanh' };
  act(() => rename.mock.lastCall?.[1].onSuccess());
  rerender(
    <ResponsiveModal open onOpenChange={vi.fn()} title="Invite">
      <InviteLinkSection />
    </ResponsiveModal>
  );
  expect(screen.getByText('Trà xanh')).toBeVisible();
  expect(
    (screen.getByRole('textbox', { name: 'yourLink' }) as HTMLInputElement)
      .value
  ).toContain('/i/7kq2mxp9wb');
});

it('can cancel a name or explicitly clear it', () => {
  profileQuery.data = { handle: 'an01', displayName: 'Sample' };
  renderSection();
  fireEvent.click(screen.getByRole('button', { name: 'appearEdit' }));
  fireEvent.click(screen.getByRole('button', { name: 'cancel' }));
  expect(rename).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'appearEdit' }));
  fireEvent.change(screen.getByRole('textbox', { name: 'appearTitle' }), {
    target: { value: '' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'save' }));
  expect(rename).toHaveBeenCalledWith(null, expect.any(Object));
});

describe('the profile request fails', () => {
  it('swaps the pulse for a centred retry in the same box and keeps it through the retry', () => {
    profileQuery.data = undefined;
    const { container, rerender } = renderSection();
    const box = () =>
      container.ownerDocument.querySelector('.min-h-\\[76px\\]') as Element;
    expect(box()).toHaveClass('motion-safe:animate-pulse', 'rounded-xl');
    expect(screen.queryByRole('status')).toBeNull();

    profileQuery.isError = true;
    rerender(
      <ResponsiveModal open onOpenChange={vi.fn()} title="Invite">
        <InviteLinkSection />
      </ResponsiveModal>
    );
    expect(box()).not.toHaveClass('motion-safe:animate-pulse');
    expect(box()).toHaveClass(
      'items-center',
      'justify-center',
      'bg-kallo-track'
    );
    expect(screen.getByText('loadError')).toHaveClass('text-kallo-error');

    fireEvent.click(screen.getByRole('button', { name: 'retry' }));
    expect(refetch).toHaveBeenCalledTimes(1);
    expect(refetch).toHaveBeenCalledWith({ cancelRefetch: false });

    profileQuery.isError = false;
    profileQuery.isFetching = true;
    rerender(
      <ResponsiveModal open onOpenChange={vi.fn()} title="Invite">
        <InviteLinkSection />
      </ResponsiveModal>
    );
    expect(box()).not.toHaveClass('motion-safe:animate-pulse');
    expect(screen.getByText('loadError')).toBeInTheDocument();
    const retry = screen.getByRole('button', { name: 'retry' });
    expect(retry).toHaveAttribute('aria-busy', 'true');
    fireEvent.click(retry);
    expect(refetch).toHaveBeenCalledTimes(1);
  });
});
