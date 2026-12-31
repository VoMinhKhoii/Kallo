// @vitest-environment jsdom
import { act, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { OlderPages } from '@/hooks/pagination/use-older-pages';
import { ThreadFeed } from '../thread-feed';

vi.mock('@/components/groups/outage/circle-outage', () => ({
  CircleOutage: () => <p>outage</p>,
}));

const older = (isFeedError: boolean): OlderPages => ({
  status: 'idle',
  canAutoLoad: false,
  isFeedError,
  loadOlder: vi.fn(),
  retry: vi.fn(),
});

const feed = (isPending: boolean, isFeedError: boolean) => (
  <ThreadFeed
    entries={[]}
    emptyMessage="nobody yet"
    isPending={isPending}
    isFetching={isPending}
    refetch={vi.fn()}
    older={older(isFeedError)}
  />
);

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

it('goes from the outage straight to the feed when a retry takes 0.5 s', () => {
  const { rerender } = render(feed(false, true));
  rerender(feed(true, true));
  act(() => vi.advanceTimersByTime(400));
  act(() => vi.advanceTimersByTime(100));
  expect(screen.getByText('outage')).toBeInTheDocument();

  rerender(feed(false, false));
  expect(screen.queryByText('outage')).toBeNull();
  expect(screen.getByText('nobody yet')).toBeInTheDocument();
});
