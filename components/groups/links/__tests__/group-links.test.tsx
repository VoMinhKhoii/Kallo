// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import type { ReactNode } from 'react';
import { beforeEach, expect, it, vi } from 'vitest';
import { ApiError } from '@/lib/core/errors/client';
import { GroupInvitation } from '../group-invitation';
import { OwnerGroupLink } from '../owner-group-link';

const { get, post, guard, paywall } = vi.hoisted(() => ({
  paywall: vi.fn(),
  get: vi.fn(),
  post: vi.fn(),
  guard: vi.fn(),
}));
vi.mock('@/lib/api/client-fetch', () => ({ request: get, postJson: post }));
vi.mock('@/components/billing/premium-guard-provider', () => ({
  usePremiumGuard: () => ({ requirePremium: guard, openPaywall: paywall }),
}));
vi.mock('next-intl', () => ({
  useTranslations: () => (key: string, values?: { date: string }) =>
    key === 'expires' ? values?.date : key,
  useLocale: () => 'vi',
}));
const link = { code: 'fixture-code', expiresAt: '2030-05-23T12:00:00.000Z' };
const guest = { status: 'available', name: 'Lunch club' };
const waiting = { ...guest, status: 'pending', requestId: 'my-request' };
const queue = {
  link,
  requests: [{ requestId: 'entry', handle: 'pine', displayName: 'Cedar' }],
};
const button = (name: string) => screen.getByRole('button', { name });
function show(
  child: ReactNode,
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
) {
  return render(
    <QueryClientProvider client={client}>{child}</QueryClientProvider>
  );
}
beforeEach(() => {
  vi.clearAllMocks();
  guard.mockReturnValue(true);
});

it('reads without writing, lets a guest withdraw the exact request, and opens a group only after approval', async () => {
  get
    .mockResolvedValueOnce(guest)
    .mockResolvedValueOnce({ ...guest, status: 'member', groupId: 'lunch' });
  post
    .mockResolvedValueOnce(waiting)
    .mockResolvedValueOnce(guest)
    .mockResolvedValueOnce(waiting);
  show(<GroupInvitation viewerId="me" code={link.code} />);
  await screen.findByText('Lunch club');
  expect(get).toHaveBeenCalledWith(
    '/api/v1/groups/join/fixture-code',
    expect.objectContaining({ signal: expect.anything() })
  );
  expect(post).not.toHaveBeenCalled();
  fireEvent.click(button('request'));
  await screen.findByText('pending');
  expect(screen.queryByText('openGroup')).toBeNull();
  fireEvent.click(button('withdraw'));
  await screen.findByText('request');
  expect(post.mock.calls).toEqual([
    ['/api/v1/groups/join/fixture-code', { action: 'request' }],
    [
      '/api/v1/groups/join/fixture-code',
      { action: 'withdraw', requestId: 'my-request' },
    ],
  ]);
  fireEvent.click(button('request'));
  await screen.findByText('pending');
  fireEvent.click(button('refresh'));
  expect(await screen.findByText('openGroup')).toHaveAttribute(
    'href',
    '/circle/g/lunch'
  );
  expect(post).toHaveBeenCalledTimes(3);
});

it('gates creation, confirms a particular applicant, then revokes the current link', async () => {
  get.mockResolvedValueOnce({ link: null, requests: [] });
  post
    .mockResolvedValueOnce(queue)
    .mockResolvedValueOnce({ link, requests: [] })
    .mockResolvedValueOnce({ link: null, requests: [] });
  show(<OwnerGroupLink groupId="lunch" />);
  await screen.findByText('create');
  guard.mockReturnValueOnce(false);
  fireEvent.click(button('create'));
  expect(post).not.toHaveBeenCalled();
  fireEvent.click(button('create'));
  await screen.findByText('Cedar (@pine)');
  expect(screen.getByRole('textbox')).toHaveValue(
    window.location.origin + '/vi/join/fixture-code'
  );
  const submit = (label: string) =>
    fireEvent.click(
      within(screen.getByRole('alertdialog')).getByRole('button', {
        name: label,
      })
    );
  fireEvent.click(button('approve'));
  expect(screen.getByText('approveNote')).toBeInTheDocument();
  submit('cancel');
  expect(post).toHaveBeenCalledTimes(1);
  fireEvent.click(button('approve'));
  submit('approve');
  await waitFor(() => expect(screen.queryByText('Cedar (@pine)')).toBeNull());
  fireEvent.click(button('revoke'));
  submit('revoke');
  await screen.findByText('create');
  expect(post.mock.calls).toEqual([
    ['/api/v1/chat-groups/lunch/link', { action: 'create' }],
    [
      '/api/v1/chat-groups/lunch/link',
      { action: 'approve', requestId: 'entry' },
    ],
    ['/api/v1/chat-groups/lunch/link', { action: 'revoke', code: link.code }],
  ]);
});

it('refusing a request is available after a plan change and does not approve access', async () => {
  get.mockResolvedValueOnce(queue);
  post.mockResolvedValueOnce({ link, requests: [] });
  guard.mockReturnValue(false);
  show(<OwnerGroupLink groupId="lunch" />);
  await screen.findByText('Cedar (@pine)');
  fireEvent.click(button('decline'));
  await waitFor(() => expect(screen.queryByText('Cedar (@pine)')).toBeNull());
  expect(post.mock.calls).toEqual([
    [
      '/api/v1/chat-groups/lunch/link',
      { action: 'decline', requestId: 'entry' },
    ],
  ]);
  expect(guard).not.toHaveBeenCalled();
});

it('shows the local calendar day and time for expiry across midnight', async () => {
  const expiresAt = new Date(2030, 4, 23, 0, 15).toISOString();
  get.mockResolvedValueOnce({ ...queue, link: { ...link, expiresAt } });
  show(<OwnerGroupLink groupId="lunch" />);
  expect(await screen.findByText('23/5/2030, 00:15')).toBeVisible();
});

it('shows a declined decision, makes asking again explicit and opens the paywall for the visitor’s own limit', async () => {
  get.mockResolvedValue({ ...guest, status: 'declined' });
  post.mockRejectedValueOnce(new ApiError('feature_locked', 402, false));
  show(<GroupInvitation viewerId="me" code={link.code} />);
  await screen.findByText('refused');
  expect(post).not.toHaveBeenCalled();
  fireEvent.click(button('askAgain'));
  await waitFor(() => expect(paywall).toHaveBeenCalledTimes(1));
});

it.each(['approve', 'revoke'])(
  'honours a confirmed %s while the owner queue refreshes',
  async (action) => {
    const client = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    get
      .mockResolvedValueOnce(queue)
      .mockImplementationOnce(() => new Promise(() => {}));
    post.mockResolvedValueOnce({ link: null, requests: [] });
    show(<OwnerGroupLink groupId="lunch" />, client);
    await screen.findByText('Cedar (@pine)');
    const refresh = button('refresh');
    fireEvent.click(button(action));
    void client.refetchQueries();
    await waitFor(() => expect(refresh).toBeDisabled());
    fireEvent.click(
      within(screen.getByRole('alertdialog')).getByRole('button', {
        name: action,
      })
    );
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    expect(post.mock.calls[0][1]).toEqual(
      action === 'approve'
        ? { action, requestId: 'entry' }
        : { action, code: link.code }
    );
  }
);
