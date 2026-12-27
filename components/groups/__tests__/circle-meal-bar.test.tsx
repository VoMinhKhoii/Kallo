// @vitest-environment jsdom
import {
  focusManager,
  QueryClient,
  QueryClientProvider,
} from '@tanstack/react-query';
import { act, render, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { CircleMealBar } from '@/components/groups/circle-meal-bar';

const fetchMyProfile = vi.hoisted(() => vi.fn());
vi.mock('@/lib/domain/social/circle-client', () => ({ fetchMyProfile }));
vi.mock('@/hooks/dashboard/use-dashboard-date-refresh', () => ({
  useDashboardDateRefresh: () => '2026-12-23',
}));
vi.mock('@/hooks/dashboard/use-dashboard-meal-log', () => ({
  useDashboardMealLog: () => ({}),
}));
vi.mock('@/components/billing/premium-guard-provider', () => ({
  usePremiumGuard: () => ({}),
}));
vi.mock('@/components/privacy/ai-consent-provider', () => ({
  useAiConsent: () => ({}),
}));
vi.mock('@/components/dashboard/today/meal-trigger', () => ({
  InlineMealTrigger: () => <form aria-label="meal bar" />,
}));

const renderBar = () =>
  render(
    <QueryClientProvider
      client={
        new QueryClient({ defaultOptions: { queries: { retry: false } } })
      }
    >
      <CircleMealBar />
    </QueryClientProvider>
  ).container;

afterEach(() => focusManager.setFocused(undefined));

it('shows the bar at once but takes no input until the profile arrives', async () => {
  const profile = Promise.withResolvers<{ userId: string }>();
  fetchMyProfile.mockReturnValue(profile.promise);
  const container = renderBar();
  expect(container.querySelector('form')).toBeInTheDocument();
  expect(container.firstElementChild).toHaveAttribute('inert');

  profile.resolve({ userId: 'u1' });
  await waitFor(() =>
    expect(container.firstElementChild).not.toHaveAttribute('inert')
  );
});

it('stays away after a failed load, even while the profile is asked for again', async () => {
  fetchMyProfile.mockRejectedValueOnce(new Error('offline'));
  const container = renderBar();
  await waitFor(() => expect(container).toBeEmptyDOMElement());

  fetchMyProfile.mockReturnValue(new Promise(() => {}));
  const calls = fetchMyProfile.mock.calls.length;
  act(() => {
    focusManager.setFocused(false);
    focusManager.setFocused(true);
  });
  await waitFor(() =>
    expect(fetchMyProfile.mock.calls.length).toBeGreaterThan(calls)
  );
  expect(container).toBeEmptyDOMElement();
});
