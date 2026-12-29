// @vitest-environment jsdom

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

const { mockFetchBadge } = vi.hoisted(() => ({ mockFetchBadge: vi.fn() }));

vi.mock('@/lib/domain/notifications/client', () => ({
  fetchNotificationBadge: mockFetchBadge,
}));

import { useNotificationBadge } from '@/hooks/notifications/use-notification-badge';
import { notificationKeys } from '@/lib/domain/notifications/query-keys';

const T0 = '2026-08-28T09:00:00.000Z';
const T1 = '2026-08-28T10:00:00.000Z';
const T2 = '2026-08-28T10:05:00.000Z';

function cachedFeed(...updatedAts: string[]) {
  return {
    pages: [
      {
        items: updatedAts.map((updatedAt, index) => ({
          id: `notification-${index}`,
          updatedAt,
        })),
        nextCursor: null,
        unseenCount: updatedAts.length,
      },
    ],
    pageParams: [undefined],
  };
}

function setup(feed?: ReturnType<typeof cachedFeed>) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  if (feed) client.setQueryData(notificationKeys.feed, feed);
  const invalidateQueries = vi
    .spyOn(client, 'invalidateQueries')
    .mockResolvedValue(undefined);
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  const { result } = renderHook(() => useNotificationBadge(), { wrapper });
  return { result, invalidateQueries, client };
}

describe('useNotificationBadge', () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  it('does not invalidate on the first poll while no feed is cached', async () => {
    mockFetchBadge.mockResolvedValue({ unseen: 3, latestActivityAt: T1 });
    const { result, invalidateQueries } = setup();

    await waitFor(() => expect(result.current.data?.unseen).toBe(3));

    expect(invalidateQueries).not.toHaveBeenCalled();
  });

  it('heals a feed that settles older than the held first watermark', async () => {
    mockFetchBadge.mockResolvedValue({ unseen: 1, latestActivityAt: T2 });
    const { result, invalidateQueries, client } = setup();
    await waitFor(() => expect(result.current.data?.unseen).toBe(1));

    act(() => {
      client.setQueryData(notificationKeys.feed, cachedFeed(T1, T0));
    });

    expect(invalidateQueries).toHaveBeenCalledWith({
      queryKey: notificationKeys.feed,
    });
  });

  it('leaves a feed that settles as fresh as the held first watermark', async () => {
    mockFetchBadge.mockResolvedValue({ unseen: 1, latestActivityAt: T1 });
    const { result, invalidateQueries, client } = setup();
    await waitFor(() => expect(result.current.data?.unseen).toBe(1));

    act(() => {
      client.setQueryData(notificationKeys.feed, cachedFeed(T1, T0));
    });

    expect(invalidateQueries).not.toHaveBeenCalled();
  });

  it('heals a cached feed that is already older than the first watermark', async () => {
    mockFetchBadge.mockResolvedValue({ unseen: 1, latestActivityAt: T2 });
    const { result, invalidateQueries } = setup(cachedFeed(T1, T0));

    await waitFor(() => expect(result.current.data?.unseen).toBe(1));

    expect(invalidateQueries).toHaveBeenCalledWith({
      queryKey: notificationKeys.feed,
    });
  });

  it('leaves a cached feed as fresh as the first watermark alone', async () => {
    mockFetchBadge.mockResolvedValue({ unseen: 1, latestActivityAt: T1 });
    const { result, invalidateQueries } = setup(cachedFeed(T1, T0));

    await waitFor(() => expect(result.current.data?.unseen).toBe(1));

    expect(invalidateQueries).not.toHaveBeenCalled();
  });

  it('baselines an empty inbox without invalidating', async () => {
    mockFetchBadge.mockResolvedValue({ unseen: 0, latestActivityAt: null });
    const { result, invalidateQueries } = setup();

    await waitFor(() =>
      expect(result.current.data?.latestActivityAt).toBeNull()
    );

    expect(invalidateQueries).not.toHaveBeenCalled();
  });

  it('invalidates the feed when the watermark moves', async () => {
    mockFetchBadge
      .mockResolvedValueOnce({ unseen: 1, latestActivityAt: T1 })
      .mockResolvedValueOnce({ unseen: 3, latestActivityAt: T2 });
    const { result, invalidateQueries } = setup();
    await waitFor(() => expect(result.current.data?.unseen).toBe(1));

    await act(async () => {
      await result.current.refetch();
    });
    await waitFor(() => expect(result.current.data?.unseen).toBe(3));

    expect(invalidateQueries).toHaveBeenCalledWith({
      queryKey: notificationKeys.feed,
    });
  });

  it('invalidates on a re-surfacing refresh that leaves the count unchanged', async () => {
    mockFetchBadge
      .mockResolvedValueOnce({ unseen: 2, latestActivityAt: T1 })
      .mockResolvedValueOnce({ unseen: 2, latestActivityAt: T2 });
    const { result, invalidateQueries } = setup();
    await waitFor(() => expect(result.current.data?.latestActivityAt).toBe(T1));

    await act(async () => {
      await result.current.refetch();
    });
    await waitFor(() => expect(result.current.data?.latestActivityAt).toBe(T2));

    expect(invalidateQueries).toHaveBeenCalledWith({
      queryKey: notificationKeys.feed,
    });
  });

  it('leaves the feed alone while the watermark holds', async () => {
    mockFetchBadge
      .mockResolvedValueOnce({ unseen: 2, latestActivityAt: T1 })
      .mockResolvedValueOnce({ unseen: 2, latestActivityAt: T1 })
      .mockResolvedValueOnce({ unseen: 0, latestActivityAt: T1 });
    const { result, invalidateQueries } = setup();
    await waitFor(() => expect(result.current.data?.unseen).toBe(2));

    await act(async () => {
      await result.current.refetch();
    });
    await waitFor(() => expect(result.current.data?.unseen).toBe(2));
    await act(async () => {
      await result.current.refetch();
    });
    await waitFor(() => expect(result.current.data?.unseen).toBe(0));

    expect(invalidateQueries).not.toHaveBeenCalled();
  });
});
