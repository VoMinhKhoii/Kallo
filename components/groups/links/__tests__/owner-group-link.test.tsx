// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';
import { ApiError } from '@/lib/core/errors/client';
import { OwnerGroupLink } from '../owner-group-link';

const { get, post, requirePremium, toast } = vi.hoisted(() => ({
  get: vi.fn(),
  post: vi.fn(),
  requirePremium: vi.fn(),
  toast: { success: vi.fn(), error: vi.fn() },
}));
vi.mock('sonner', () => ({ toast }));
vi.mock('@/lib/api/client-fetch', () => ({ request: get, postJson: post }));
vi.mock('@/components/billing/premium-guard-provider', () => ({
  usePremiumGuard: () => ({ requirePremium }),
}));

const code = '4hjt8rvn3c';
const live = { link: { code, expiresAt: '2030-05-23T12:00:00.000Z' } };
const path = '/api/v1/chat-groups/lunch/link';
const button = (name: string) => screen.getByRole('button', { name });
const renderPanel = () =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <OwnerGroupLink groupId="lunch" groupName="Lunch club" />
    </QueryClientProvider>
  );

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
  requirePremium.mockReturnValue(true);
});

it('creates a link only on an allowed plan, then shows it', async () => {
  get.mockResolvedValue({ link: null });
  post.mockResolvedValue(live);
  renderPanel();
  await waitFor(() => expect(button('create')).toBeEnabled());
  requirePremium.mockReturnValueOnce(false);
  fireEvent.click(button('create'));
  expect(post).not.toHaveBeenCalled();
  fireEvent.click(button('create'));
  const field = await screen.findByRole('textbox', { name: 'manage' });
  expect(field).toHaveValue(`${window.location.host}/i/${code}`);
  expect(post).toHaveBeenCalledWith(path, { action: 'create' });
});

it('disables the exact link after a confirmation', async () => {
  get.mockResolvedValue(live);
  post.mockResolvedValue({ link: null });
  renderPanel();
  await waitFor(() => expect(button('disable')).toBeEnabled());
  fireEvent.click(button('disable'));
  const dialog = await screen.findByRole('alertdialog');
  expect(dialog).toHaveAccessibleName('disableTitle');
  expect(post).not.toHaveBeenCalled();
  fireEvent.click(within(dialog).getByRole('button', { name: 'disable' }));
  await waitFor(() =>
    expect(post).toHaveBeenCalledWith(path, { action: 'disable', code })
  );
  expect(await screen.findByRole('button', { name: 'create' })).toBeVisible();
  expect(toast.success).toHaveBeenCalledWith('disabled', expect.anything());
});

it('keeps the link and explains a refused change', async () => {
  get.mockResolvedValue({ link: null });
  post.mockRejectedValue(new ApiError('feature_locked', 402, false));
  renderPanel();
  await waitFor(() => expect(button('create')).toBeEnabled());
  fireEvent.click(button('create'));
  await waitFor(() =>
    expect(toast.error).toHaveBeenCalledWith('premium', expect.anything())
  );
});

it('offers a retry when the link cannot load', async () => {
  get.mockRejectedValueOnce(new ApiError('NETWORK', 0, true));
  get.mockResolvedValueOnce(live);
  renderPanel();
  fireEvent.click(await screen.findByRole('button', { name: 'retry' }));
  expect(await screen.findByRole('textbox')).toBeVisible();
});
