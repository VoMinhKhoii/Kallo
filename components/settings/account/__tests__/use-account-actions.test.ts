// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { exportMyDataAction, deleteAccountAction, clearDrafts, toastError } =
  vi.hoisted(() => ({
    exportMyDataAction: vi.fn(),
    deleteAccountAction: vi.fn(),
    clearDrafts: vi.fn(),
    toastError: vi.fn(),
  }));
vi.mock('@/lib/actions/identity/account', () => ({
  exportMyDataAction,
  deleteAccountAction,
}));
vi.mock('@/lib/domain/logging/drafts/composer-drafts', () => ({
  clearComposerDrafts: clearDrafts,
}));
vi.mock('@/lib/infra/supabase/client', () => ({ createClient: vi.fn() }));
vi.mock('next-intl', () => ({ useTranslations: () => (key: string) => key }));
vi.mock('sonner', () => ({ toast: { error: toastError } }));

import { useAccountActions } from '@/components/settings/account/use-account-actions';
import { createClient } from '@/lib/infra/supabase/client';

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
});
afterEach(() => vi.restoreAllMocks());

describe('account export download', () => {
  it('shows localized retry copy without downloading a throttle envelope', async () => {
    exportMyDataAction.mockResolvedValue({
      error: { code: 'RATE_LIMITED', status: 429 },
      retryAfterSeconds: 5,
    });
    const { result } = renderHook(() => useAccountActions('owner'));
    const createElement = vi.spyOn(document, 'createElement');
    await act(() => result.current.handleExport());
    expect(toastError).toHaveBeenCalledExactlyOnceWith('exportRateLimited');
    expect(createElement).not.toHaveBeenCalled();
    expect(result.current.exportPending).toBe(false);
    expect(exportMyDataAction).toHaveBeenCalledExactlyOnceWith({
      expectedUserId: 'owner',
    });
  });

  it('preserves the generic localized failure for an export read error', async () => {
    exportMyDataAction.mockRejectedValue(new Error('statement timeout'));
    const { result } = renderHook(() => useAccountActions('owner'));
    await act(() => result.current.handleExport());
    expect(toastError).toHaveBeenCalledExactlyOnceWith('exportError');
    expect(result.current.exportPending).toBe(false);
  });
});

describe('account sign-out', () => {
  // A rejected sign-out keeps the hook off `window.location.assign`, which
  // jsdom does not implement; only the scope passed to Supabase is checked.
  it('passes scope local to signOut, so the iOS session is not revoked', async () => {
    const signOut = vi
      .fn()
      .mockResolvedValue({ error: new Error('sign-out failed') });
    vi.mocked(createClient).mockReturnValue({
      auth: { signOut },
    } as unknown as ReturnType<typeof createClient>);
    const { result } = renderHook(() => useAccountActions('owner'));
    await act(() => result.current.handleSignOut());
    expect(signOut).toHaveBeenCalledExactlyOnceWith({ scope: 'local' });
  });
});

describe('account deletion', () => {
  const getUser = vi.fn();
  beforeEach(() => {
    vi.mocked(createClient).mockReturnValue({
      auth: { getUser },
    } as unknown as ReturnType<typeof createClient>);
  });

  it('reports an unconfirmed failure in place, once, without a toast or retry', async () => {
    deleteAccountAction.mockRejectedValue(new Error('503'));
    const { result } = renderHook(() => useAccountActions('owner'));

    await act(() => result.current.handleDelete());

    expect(result.current.deleteProblem).toBe('unconfirmed');
    expect(result.current.deletePending).toBe(false);
    expect(deleteAccountAction).toHaveBeenCalledExactlyOnceWith({
      expectedUserId: 'owner',
    });
    expect(getUser).not.toHaveBeenCalled();
    expect(toastError).not.toHaveBeenCalled();
    expect(clearDrafts).not.toHaveBeenCalled();
  });

  it('checks the same account still exists before a deliberate second request', async () => {
    deleteAccountAction.mockRejectedValueOnce(new Error('503'));
    getUser.mockResolvedValue({ data: { user: { id: 'owner' } }, error: null });
    const { result } = renderHook(() => useAccountActions('owner'));
    await act(() => result.current.handleDelete());

    deleteAccountAction.mockResolvedValueOnce({ success: true });
    await act(() => result.current.handleDelete());

    expect(getUser).toHaveBeenCalledTimes(1);
    expect(deleteAccountAction).toHaveBeenCalledTimes(2);
    expect(clearDrafts).toHaveBeenCalledTimes(1);
    expect(result.current.deleteProblem).toBeNull();
    expect(result.current.deletePending).toBe(true);
  });

  it('leaves without a second request when the first deletion went through', async () => {
    deleteAccountAction.mockRejectedValueOnce(new Error('lost reply'));
    getUser.mockResolvedValue({
      data: { user: null },
      error: { status: 403, code: 'user_not_found' },
    });
    const { result } = renderHook(() => useAccountActions('owner'));
    await act(() => result.current.handleDelete());

    await act(() => result.current.handleDelete());

    expect(deleteAccountAction).toHaveBeenCalledTimes(1);
    expect(clearDrafts).toHaveBeenCalledTimes(1);
    expect(result.current.deleteProblem).toBeNull();
    expect(result.current.deletePending).toBe(true);
  });

  it.each([
    [
      'checkFailed',
      () => ({ data: { user: null }, error: { status: 0, code: undefined } }),
    ],
    [
      'checkFailed',
      () => {
        throw new Error('offline');
      },
    ],
    [
      'accountChanged',
      () => ({ data: { user: { id: 'someone-else' } }, error: null }),
    ],
  ])('blocks a repeat delete it cannot verify (%s)', async (problem, read) => {
    deleteAccountAction.mockRejectedValueOnce(new Error('503'));
    getUser.mockImplementation(async () => read());
    const { result } = renderHook(() => useAccountActions('owner'));
    await act(() => result.current.handleDelete());

    await act(() => result.current.handleDelete());

    expect(deleteAccountAction).toHaveBeenCalledTimes(1);
    expect(result.current.deleteProblem).toBe(problem);
    expect(result.current.deletePending).toBe(false);
    expect(toastError).not.toHaveBeenCalled();
  });

  it('never reports failure after a confirmed deletion whose local exit throws', async () => {
    deleteAccountAction.mockResolvedValueOnce({ success: true });
    clearDrafts.mockImplementationOnce(() => {
      throw new Error('storage blocked');
    });
    const { result } = renderHook(() => useAccountActions('owner'));

    await act(() => result.current.handleDelete());
    await act(() => result.current.handleDelete());

    expect(result.current.deleteProblem).toBeNull();
    expect(result.current.deletePending).toBe(true);
    expect(deleteAccountAction).toHaveBeenCalledTimes(1);
  });
});
