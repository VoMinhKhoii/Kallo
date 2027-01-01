// @vitest-environment jsdom
import { act, fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ResponsiveModal } from '@/components/shared/responsive-modal';
import { ApiError } from '@/lib/core/errors/client';
import { InviteLinkSection } from '../invite-link-section';

const mutate = vi.fn();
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
  useSaveProfile: () => ({ mutate, isPending: false }),
}));

beforeEach(() => {
  mutate.mockReset();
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

function conflict() {
  return new ApiError('CONFLICT', 409, false);
}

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

it('edits the display name without sending a handle or replacing the link', () => {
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
  expect(mutate).not.toHaveBeenCalled();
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
  ).toContain('/invite/an01');
});

it('can cancel a name or explicitly clear it without claiming a new link', () => {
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
  expect(mutate).not.toHaveBeenCalled();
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

describe('the clipboard refuses the link', () => {
  function stubClipboard(writeText: () => Promise<void>) {
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText },
    });
  }

  function stubPointer(coarse: boolean) {
    Object.defineProperty(window, 'matchMedia', {
      configurable: true,
      value: (query: string) => ({ matches: coarse, media: query }),
    });
  }

  it('selects the whole link and names the shortcut, with no toast or success', async () => {
    stubClipboard(() => Promise.reject(new Error('denied')));
    stubPointer(false);
    vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue(
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64)'
    );
    renderSection();
    const link = screen.getByRole('textbox', {
      name: 'yourLink',
    }) as HTMLInputElement;

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'copy' }));
    });

    expect(toastError).not.toHaveBeenCalled();
    expect(screen.queryByText('copied')).toBeNull();
    expect(link).toHaveFocus();
    expect(link.selectionStart).toBe(0);
    expect(link.selectionEnd).toBe(link.value.length);
    expect(link.value).toMatch(/\/en\/invite\/an01$/u);
    expect(screen.getByText('copySelectedCtrl')).toHaveClass('text-kallo-text');
    expect(link).toHaveAttribute(
      'aria-describedby',
      screen.getByText('copySelectedCtrl').id
    );
  });

  it('names the Mac shortcut on a Mac and the touch steps on a touch screen', async () => {
    stubClipboard(() => Promise.reject(new Error('denied')));
    stubPointer(false);
    const agent = vi
      .spyOn(navigator, 'userAgent', 'get')
      .mockReturnValue('Mozilla/5.0 (Macintosh; Intel Mac OS X 15_0)');
    renderSection();
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'copy' }));
    });
    expect(screen.getByText('copySelectedMac')).toBeInTheDocument();

    stubPointer(true);
    agent.mockReturnValue('Mozilla/5.0 (iPhone; CPU iPhone OS 19_0)');
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'copy' }));
    });
    expect(screen.getByText('copySelectedTouch')).toBeInTheDocument();
  });

  it('drops the hint once a later copy succeeds', async () => {
    let fail = true;
    stubClipboard(() =>
      fail ? Promise.reject(new Error('denied')) : Promise.resolve()
    );
    stubPointer(false);
    renderSection();
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'copy' }));
    });
    expect(screen.getByText(/copySelected/u)).toBeInTheDocument();

    fail = false;
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'copy' }));
    });
    expect(screen.queryByText(/copySelected/u)).toBeNull();
    expect(screen.getByText('hint')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'copied' })).toBeInTheDocument();
  });
});

describe('the new link is taken', () => {
  function editTo(value: string) {
    fireEvent.change(screen.getByRole('textbox', { name: 'editTitle' }), {
      target: { value },
    });
  }

  it('shows the conflict under the field, keeps the text and blocks that exact ending', () => {
    renderSection();
    fireEvent.click(screen.getByRole('button', { name: 'editLink' }));
    editTo('minhanh');
    fireEvent.click(screen.getByRole('button', { name: 'save' }));
    act(() => mutate.mock.lastCall?.[1].onError(conflict()));

    const field = screen.getByRole('textbox', { name: 'editTitle' });
    expect(field).toHaveValue('minhanh');
    expect(field).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByText('endTaken')).toHaveClass('text-kallo-error');
    expect(field).toHaveAttribute(
      'aria-describedby',
      screen.getByText('endTaken').id
    );
    expect(toastError).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'save' })).toBeDisabled();

    fireEvent.keyDown(field, { key: 'Enter' });
    expect(mutate).toHaveBeenCalledTimes(1);

    editTo('minhanh2');
    expect(screen.queryByText('endTaken')).toBeNull();
    expect(screen.getByRole('button', { name: 'save' })).toBeEnabled();

    editTo(' @MinhAnh ');
    expect(screen.getByText('endTaken')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'save' })).toBeDisabled();
  });

  it('shows a network failure under the field, no toast, and allows a retry', () => {
    renderSection();
    fireEvent.click(screen.getByRole('button', { name: 'editLink' }));
    editTo('minhanh');
    fireEvent.click(screen.getByRole('button', { name: 'save' }));
    act(() =>
      mutate.mock.lastCall?.[1].onError(new ApiError('NETWORK', 0, true))
    );

    const field = screen.getByRole('textbox', { name: 'editTitle' });
    expect(toastError).not.toHaveBeenCalled();
    expect(screen.queryByText('endTaken')).toBeNull();
    expect(screen.getByText('endError')).toHaveClass('text-kallo-error');
    expect(field).toHaveAttribute(
      'aria-describedby',
      screen.getByText('endError').id
    );
    expect(field).toHaveValue('minhanh');
    expect(screen.getByRole('button', { name: 'save' })).toBeEnabled();

    fireEvent.click(screen.getByRole('button', { name: 'save' }));
    expect(mutate).toHaveBeenCalledTimes(2);
    expect(screen.queryByText('endError')).toBeNull();
    expect(screen.getByText('editHint')).toBeInTheDocument();

    act(() => mutate.mock.lastCall?.[1].onSuccess());
    expect(toastSuccess).toHaveBeenCalledWith('endSaved');
    expect(screen.queryByRole('textbox', { name: 'editTitle' })).toBeNull();
  });

  it('drops the network error once the ending changes', () => {
    renderSection();
    fireEvent.click(screen.getByRole('button', { name: 'editLink' }));
    editTo('minhanh');
    fireEvent.click(screen.getByRole('button', { name: 'save' }));
    act(() =>
      mutate.mock.lastCall?.[1].onError(new ApiError('NETWORK', 0, true))
    );
    editTo('minhanh2');
    expect(screen.queryByText('endError')).toBeNull();
    expect(screen.getByText('editHint')).toBeInTheDocument();
  });

  it('never pins a late conflict on a newer edit, even after cancel and reopen', () => {
    renderSection();
    fireEvent.click(screen.getByRole('button', { name: 'editLink' }));
    editTo('minhanh');
    fireEvent.click(screen.getByRole('button', { name: 'save' }));
    const late = mutate.mock.lastCall?.[1];

    fireEvent.click(screen.getByRole('button', { name: 'cancel' }));
    fireEvent.click(screen.getByRole('button', { name: 'editLink' }));
    editTo('linh');
    act(() => late.onError(conflict()));

    expect(screen.getByRole('textbox', { name: 'editTitle' })).toHaveValue(
      'linh'
    );
    expect(screen.queryByText('endTaken')).toBeNull();
    expect(screen.getByRole('button', { name: 'save' })).toBeEnabled();

    act(() => late.onError(new ApiError('NETWORK', 0, true)));
    expect(screen.queryByText('endError')).toBeNull();

    act(() => late.onSuccess());
    expect(screen.getByRole('textbox', { name: 'editTitle' })).toHaveValue(
      'linh'
    );
    expect(toastSuccess).not.toHaveBeenCalled();
    expect(toastError).not.toHaveBeenCalled();

    editTo('minhanh');
    expect(screen.getByText('endTaken')).toBeInTheDocument();
  });
});
