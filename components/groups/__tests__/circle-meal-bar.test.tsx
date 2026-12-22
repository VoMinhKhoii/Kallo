import { render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { CircleMealBar } from '@/components/groups/circle-meal-bar';

const profile = vi.hoisted(() => ({
  current: {} as { data?: { userId: string }; isPending: boolean },
}));
vi.mock('@tanstack/react-query', () => ({ useQueryClient: () => ({}) }));
vi.mock('@/hooks/profile/use-profile', () => ({
  useMyProfile: () => profile.current,
}));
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

it('holds the bar height while the profile loads, so the feed does not jump', () => {
  profile.current = { isPending: true };
  const { container, rerender } = render(<CircleMealBar />);
  expect(container.firstElementChild).toHaveClass('h-12', 'mb-3');
  expect(screen.queryByRole('form')).toBeNull();

  profile.current = { data: { userId: 'u1' }, isPending: false };
  rerender(<CircleMealBar />);
  expect(screen.getByRole('form', { name: 'meal bar' })).toBeInTheDocument();

  profile.current = { isPending: false };
  rerender(<CircleMealBar />);
  expect(container).toBeEmptyDOMElement();
});
