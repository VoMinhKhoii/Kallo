// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import type { ReactElement } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { APP_STORE_URL } from '@/lib/app-links/app-store';
import { ApiError } from '@/lib/core/errors/client';
import { UnavailableInvitation } from '../invitation-parts';
import { SignedInInvitation } from '../signed-in-invitation';
import { SignedOutInvitation } from '../signed-out-invitation';

const { post, openPaywall, openDialog, toastError } = vi.hoisted(() => ({
  post: vi.fn(),
  openPaywall: vi.fn(),
  openDialog: vi.fn(),
  toastError: vi.fn(),
}));
vi.mock('sonner', () => ({ toast: { error: toastError } }));
vi.mock('@/lib/api/client-fetch', () => ({ postJson: post }));
vi.mock('@/components/billing/premium-guard-provider', () => ({
  usePremiumGuard: () => ({ openPaywall }),
}));
vi.mock('@/components/auth/auth-provider', () => ({
  useAuthDialog: () => ({ openDialog }),
}));

const code = '7kq2mxp9wb';
const friend = { kind: 'friend', status: 'open', from: 'Alex' } as const;
const group = {
  kind: 'group',
  status: 'open',
  from: 'Alex',
  name: 'Lunch club',
  groupId: null,
} as const;
const base = {
  inviteRef: code,
  device: 'computer',
  returnUrl: `https://kallo.fit/i/${code}`,
} as const;
const show = (ui: ReactElement) =>
  render(
    <QueryClientProvider client={new QueryClient()}>{ui}</QueryClientProvider>
  );
const heading = () => screen.getByRole('heading').textContent?.trim();
const settled = (title: string) => waitFor(() => expect(heading()).toBe(title));
const press = (name: string) =>
  act(async () => {
    fireEvent.click(screen.getByRole('button', { name }));
  });

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
});
afterEach(() => vi.useRealTimers());

describe('signed in', () => {
  it('joins a group in one tap and offers the group', async () => {
    post.mockResolvedValue({ ...group, status: 'joined', groupId: 'lunch' });
    show(<SignedInInvitation {...base} initial={group} />);
    expect(heading()).toBe('groupOpen Lunch club');
    expect(screen.getAllByRole('button')).toHaveLength(1);
    await press('join');
    expect(post).toHaveBeenCalledWith(`/api/v1/invites/${code}/accept`, {});
    await settled('groupJoined Lunch club');
    expect(screen.getByRole('link', { name: 'openGroup' })).toHaveAttribute(
      'href',
      '/circle/g/lunch'
    );
  });

  it('accepts a friend in one tap', async () => {
    post.mockResolvedValue({ ...friend, status: 'joined' });
    show(<SignedInInvitation {...base} initial={friend} />);
    expect(heading()).toBe('Alex friendOpen');
    await press('accept');
    await settled('friendJoined Alex');
    expect(screen.getByRole('link', { name: 'openCircle' })).toBeVisible();
  });

  it.each([
    [409, 'Lunch club groupFull'],
    [404, 'unavailable unavailableNote'],
    [0, 'groupOpen Lunch club'],
  ])('answers a %i in place', async (status, title) => {
    post.mockRejectedValue(new ApiError('X', status, false));
    show(<SignedInInvitation {...base} initial={group} />);
    await press('join');
    await settled(title);
    expect(openPaywall).not.toHaveBeenCalled();
    expect(toastError).toHaveBeenCalledTimes(status === 0 ? 1 : 0);
  });

  it.each([
    [group, 'join', 'limitGroup', 'groupOpen Lunch club'],
    [friend, 'accept', 'limitFriend', 'Alex friendOpen'],
  ] as const)(
    'explains your own plan limit before the plans (%#)',
    async (initial, action, limit, title) => {
      post.mockRejectedValue(new ApiError('feature_locked', 402, false));
      show(<SignedInInvitation {...base} initial={initial} />);
      await press(action);
      const dialog = await screen.findByRole('alertdialog', { name: limit });
      expect(dialog).toHaveAccessibleDescription(`${limit}Note`);
      expect(openPaywall).not.toHaveBeenCalled();
      await press('notNow');
      expect(screen.queryByRole('alertdialog')).toBeNull();
      expect(openPaywall).not.toHaveBeenCalled();
      await settled(title);

      await press(action);
      await screen.findByRole('alertdialog', { name: limit });
      await press('viewPlans');
      expect(openPaywall).toHaveBeenCalledOnce();
    }
  );

  it('names the sender who cannot add more friends', async () => {
    post.mockRejectedValue(new ApiError('CIRCLE_LIMIT', 409, false));
    show(<SignedInInvitation {...base} initial={friend} />);
    await press('accept');
    await settled('Alex friendFull');
  });

  it.each([
    [{ ...friend, status: 'own' }, 'friendOwn'],
    [{ ...friend, status: 'joined' }, 'friendJoined Alex'],
    [{ ...group, status: 'full' }, 'Lunch club groupFull'],
  ] as const)('leads out of a settled invitation', (initial, title) => {
    show(<SignedInInvitation {...base} initial={initial} />);
    expect(heading()).toBe(title);
    expect(screen.queryByRole('button')).toBeNull();
    expect(screen.getByRole('link')).toHaveAttribute('href', '/circle');
  });
});

describe('signed out', () => {
  it('offers only sign-in on a computer', async () => {
    show(<SignedOutInvitation {...base} initial={group} />);
    expect(screen.queryByRole('link')).toBeNull();
    await press('signInGroup');
    expect(openDialog).toHaveBeenCalledWith('sign-up');
  });

  it('opens the app on an iPhone, and the App Store when that led nowhere', async () => {
    vi.useFakeTimers();
    show(<SignedOutInvitation {...base} device="iphone" initial={friend} />);
    const open = screen.getByRole('link', { name: 'openApp' });
    expect(open).toHaveAttribute('href', `nham://invite/${code}`);
    expect(screen.getByText('about')).toBeVisible();
    fireEvent.click(open);
    await act(async () => vi.advanceTimersByTime(1500));
    const links = screen.getAllByRole('link');
    expect(links.map((link) => link.textContent)).toEqual([
      'appStore',
      'openApp',
    ]);
    expect(links[0]).toHaveAttribute('href', APP_STORE_URL);
    expect(links[1]).toHaveAttribute('href', `nham://invite/${code}`);
    expect(screen.getByText('afterInstall')).toBeVisible();
    expect(screen.queryByText('about')).toBeNull();
    await press('web');
    expect(openDialog).toHaveBeenCalledOnce();
  });

  it('shows how to come back before anyone leaves for the App Store', async () => {
    show(<SignedOutInvitation {...base} device="iphone" initial={group} />);
    const stores = () =>
      screen
        .getAllByRole('link')
        .filter((link) => link.getAttribute('href') === APP_STORE_URL);
    expect(stores()).toHaveLength(0);
    await press('getApp');
    expect(stores()).toHaveLength(1);
    expect(screen.getByText('afterInstall')).toBeVisible();
  });

  it('puts the web first on Android and falls back to this page from the app link', () => {
    show(<SignedOutInvitation {...base} device="android" initial={group} />);
    expect(screen.getByRole('button', { name: 'signInGroup' })).toBeVisible();
    const href = screen
      .getByRole('link', { name: 'openApp' })
      .getAttribute('href');
    expect(href).toMatch(/^intent:\/\/invite\/7kq2mxp9wb#Intent;scheme=nham;/);
    expect(href).toContain(
      `S.browser_fallback_url=${encodeURIComponent(base.returnUrl)};`
    );
  });

  it('does not ask anyone to sign in for a full group', () => {
    show(
      <SignedOutInvitation {...base} initial={{ ...group, status: 'full' }} />
    );
    expect(screen.queryByRole('button')).toBeNull();
  });
});

it('gives an unavailable link one way out, and none to a visitor', () => {
  const { rerender } = render(<UnavailableInvitation signedIn />);
  expect(screen.getByRole('link', { name: 'openCircle' })).toBeVisible();
  rerender(<UnavailableInvitation signedIn={false} />);
  expect(screen.queryByRole('link')).toBeNull();
});
