// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '@/lib/core/errors/client';
import { IdentityRows } from '../identity-rows';

const mocks = vi.hoisted(() => ({
  fetchMyProfile: vi.fn(),
  renameMyProfile: vi.fn(),
  toastError: vi.fn(),
  toastSuccess: vi.fn(),
}));

vi.mock('@/lib/domain/social/circle-client', () => ({
  fetchMyProfile: mocks.fetchMyProfile,
  renameMyProfile: mocks.renameMyProfile,
  saveMyProfile: vi.fn(),
  uploadMyAvatar: vi.fn(),
  removeMyAvatar: vi.fn(),
}));
vi.mock('sonner', () => ({
  toast: { error: mocks.toastError, success: mocks.toastSuccess },
}));
vi.mock('../avatar-field', () => ({ AvatarField: () => null }));
vi.mock('../invite-link-row', () => ({
  InviteLinkRow: ({ link }: { link: string }) => (
    <p data-testid="invite-link">{link}</p>
  ),
}));

const profile = (userId: string, displayName: string, handle: string) => ({
  userId,
  handle,
  displayName,
  avatarSeed: null,
  avatarUrl: null,
  hasCustomAvatar: false,
});

function setup(userId = 'u1') {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  const view = render(
    <QueryClientProvider client={client}>
      <IdentityRows userId={userId} />
    </QueryClientProvider>
  );
  const rerender = (nextUserId: string) =>
    view.rerender(
      <QueryClientProvider client={client}>
        <IdentityRows userId={nextUserId} />
      </QueryClientProvider>
    );
  return { client, rerender };
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
});
afterEach(() => vi.restoreAllMocks());

describe('profile read failure', () => {
  it('replaces the skeleton with a retry that reads the profile once per tap', async () => {
    const user = userEvent.setup();
    mocks.fetchMyProfile.mockRejectedValueOnce(new Error('offline'));
    setup();

    expect(await screen.findByText('loadError')).toBeInTheDocument();
    expect(mocks.fetchMyProfile).toHaveBeenCalledTimes(1);

    const pending = Promise.withResolvers<ReturnType<typeof profile>>();
    mocks.fetchMyProfile.mockReturnValueOnce(pending.promise);
    const retry = screen.getByRole('button', { name: 'retry' });
    await user.click(retry);
    expect(retry).toBeDisabled();
    expect(retry).toHaveAttribute('aria-busy', 'true');
    await user.click(retry);
    expect(mocks.fetchMyProfile).toHaveBeenCalledTimes(2);

    await act(async () => pending.resolve(profile('u1', 'Alex Tran', 'alex')));
    expect(await screen.findByRole('textbox')).toHaveValue('Alex Tran');
    expect(mocks.toastError).not.toHaveBeenCalled();
  });

  it('keeps a loaded profile when a later refresh fails', async () => {
    mocks.fetchMyProfile.mockResolvedValueOnce(
      profile('u1', 'Alex Tran', 'alex')
    );
    const { client } = setup();
    expect(await screen.findByRole('textbox')).toHaveValue('Alex Tran');

    mocks.fetchMyProfile.mockRejectedValueOnce(new Error('offline'));
    await act(() =>
      client.refetchQueries({ queryKey: ['my-profile'] }).catch(() => {})
    );

    expect(screen.getByRole('textbox')).toHaveValue('Alex Tran');
    expect(screen.queryByText('loadError')).not.toBeInTheDocument();
  });

  it('drops a loaded profile when access is lost', async () => {
    mocks.fetchMyProfile.mockResolvedValueOnce(
      profile('u1', 'Alex Tran', 'alex')
    );
    const { client } = setup();
    expect(await screen.findByRole('textbox')).toBeInTheDocument();

    mocks.fetchMyProfile.mockRejectedValueOnce(
      new ApiError('UNAUTHORIZED', 401, false)
    );
    await act(() =>
      client.refetchQueries({ queryKey: ['my-profile'] }).catch(() => {})
    );

    expect(await screen.findByText('loadError')).toBeInTheDocument();
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
  });

  it('never shows the previous account after a switch', async () => {
    mocks.fetchMyProfile.mockResolvedValueOnce(
      profile('u1', 'Alex Tran', 'alex')
    );
    const { rerender } = setup('u1');
    expect(await screen.findByRole('textbox')).toHaveValue('Alex Tran');

    const next = Promise.withResolvers<ReturnType<typeof profile>>();
    mocks.fetchMyProfile.mockReturnValueOnce(next.promise);
    rerender('u2');

    expect(screen.queryByDisplayValue('Alex Tran')).not.toBeInTheDocument();
    await act(async () => next.resolve(profile('u2', 'Minh Anh', 'minh')));
    expect(await screen.findByRole('textbox')).toHaveValue('Minh Anh');
  });

  it('refuses a profile that belongs to another account', async () => {
    mocks.fetchMyProfile.mockResolvedValueOnce(
      profile('u9', 'Someone Else', 'else')
    );
    setup('u1');

    expect(await screen.findByText('loadError')).toBeInTheDocument();
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
  });
});

describe('name save failure', () => {
  beforeEach(() => {
    mocks.fetchMyProfile.mockResolvedValue(profile('u1', 'Alex Tran', 'alex'));
  });

  it('keeps the edit, explains under the field without a toast, and lets Save retry', async () => {
    const user = userEvent.setup();
    mocks.renameMyProfile.mockRejectedValueOnce(new Error('503'));
    setup();
    const field = await screen.findByRole('textbox');
    await user.clear(field);
    await user.type(field, 'Alex Nguyen');
    await user.click(screen.getByRole('button', { name: 'nameSave' }));

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('nameError');
    expect(field).toHaveValue('Alex Nguyen');
    expect(field).toHaveAttribute('aria-invalid', 'true');
    expect(mocks.toastError).not.toHaveBeenCalled();
    expect(screen.getByTestId('invite-link')).toHaveTextContent('/invite/alex');

    mocks.fetchMyProfile.mockResolvedValue(
      profile('u1', 'Alex Nguyen', 'alex-nguyen')
    );
    mocks.renameMyProfile.mockResolvedValueOnce(
      profile('u1', 'Alex Nguyen', 'alex-nguyen')
    );
    await user.click(screen.getByRole('button', { name: 'nameSave' }));

    await waitFor(() =>
      expect(screen.getByTestId('invite-link')).toHaveTextContent(
        '/invite/alex-nguyen'
      )
    );
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(mocks.renameMyProfile).toHaveBeenCalledTimes(2);
  });

  it('clears the error as soon as the name is edited', async () => {
    const user = userEvent.setup();
    mocks.renameMyProfile.mockRejectedValueOnce(new Error('503'));
    setup();
    const field = await screen.findByRole('textbox');
    await user.type(field, '!');
    await user.keyboard('{Enter}');
    expect(await screen.findByRole('alert')).toBeInTheDocument();

    await user.type(field, '?');

    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(field).not.toHaveAttribute('aria-invalid');
  });

  it('leaves newer text alone when a late reply fails', async () => {
    const user = userEvent.setup();
    const reply = Promise.withResolvers<never>();
    mocks.renameMyProfile.mockReturnValueOnce(reply.promise);
    setup();
    const field = await screen.findByRole('textbox');
    await user.clear(field);
    await user.type(field, 'Alex N');
    await user.keyboard('{Enter}');
    await user.type(field, 'guyen');

    await act(async () => reply.reject(new Error('503')));

    expect(field).toHaveValue('Alex Nguyen');
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(field).not.toHaveAttribute('aria-invalid');
  });
});
