// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  act,
  fireEvent,
  render,
  renderHook,
  screen,
} from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useMarkNotificationRead } from '@/hooks/notifications/use-notification-state';
import { ApiError } from '@/lib/core/errors/client';
import type {
  NotificationFeedPage,
  NotificationItem,
} from '@/lib/domain/notifications/contracts';
import { notificationKeys } from '@/lib/domain/notifications/query-keys';
import { ActivityPage } from '../activity-page';

const { fetchMock, markReadMock, markSeenMock } = vi.hoisted(() => ({
  fetchMock: vi.fn(),
  markReadMock: vi.fn(),
  markSeenMock: vi.fn(),
}));

vi.mock('@/lib/domain/notifications/client', () => ({
  fetchNotifications: (cursor?: string) => fetchMock(cursor),
  postMarkNotificationsRead: (ids: string[]) => markReadMock(ids),
  postMarkNotificationsSeen: vi.fn(),
}));
vi.mock('@/hooks/notifications/use-notification-state', async (original) => ({
  ...(await original<object>()),
  useMarkNotificationsSeen: () => ({ mutate: markSeenMock }),
}));
vi.mock('../notification-row', () => ({
  NotificationRow: ({ item }: { item: NotificationItem }) => <p>{item.id}</p>,
}));
vi.mock('../share-invite-row', () => ({
  ShareInviteRow: () => null,
}));
vi.mock('../activity-states', () => ({
  ActivitySkeleton: () => null,
  ActivityError: () => <div data-testid="activity-error" />,
}));

type Observed = { callback: IntersectionObserverCallback; live: boolean };
let observers: Observed[] = [];

function intersect() {
  act(() => {
    for (const observer of observers.filter((o) => o.live)) {
      observer.callback(
        [{ isIntersecting: true } as IntersectionObserverEntry],
        {} as IntersectionObserver
      );
    }
  });
}

async function settle() {
  await act(() => new Promise((resolve) => setTimeout(resolve, 0)));
}

function item(id: string, seenAt: string | null): NotificationItem {
  return {
    id,
    type: 'share.reaction',
    actors: [],
    actorCount: 1,
    objectType: 'share',
    objectId: 's1',
    targetType: null,
    targetId: null,
    data: null,
    createdAt: '2026-12-14T08:00:00.000Z',
    updatedAt: '2026-12-14T08:00:00.000Z',
    seenAt,
    readAt: null,
    invite: null,
  };
}

function page(
  items: NotificationItem[],
  nextCursor: string | null
): NotificationFeedPage {
  return { items, nextCursor, unseenCount: 0 };
}

async function loadFirstPageThenFailOlder(error: unknown) {
  fetchMock
    .mockResolvedValueOnce(page([item('newest', null)], 'cursor-1'))
    .mockRejectedValueOnce(error);
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  const view = render(<ActivityPage />, { wrapper });
  await screen.findByText('newest');
  intersect();
  await settle();
  return { client, wrapper, ...view };
}

beforeEach(() => {
  observers = [];
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      private readonly record: Observed;
      constructor(callback: IntersectionObserverCallback) {
        this.record = { callback, live: true };
        observers.push(this.record);
      }
      observe() {}
      unobserve() {}
      disconnect() {
        this.record.live = false;
      }
    }
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
  fetchMock.mockReset();
  markReadMock.mockReset();
  markSeenMock.mockReset();
});

describe('Activity older-page failure', () => {
  it('keeps loaded rows, shows the inline retry and stops automatic pagination', async () => {
    const { client } = await loadFirstPageThenFailOlder(
      new TypeError('Failed to fetch')
    );

    expect(screen.getByText('newest')).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('loadMoreError');
    expect(screen.queryByTestId('activity-error')).not.toBeInTheDocument();

    client.setQueryData(notificationKeys.feed, (data: unknown) => data);
    await settle();
    intersect();
    await settle();

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(screen.getByRole('status')).toHaveTextContent('loadMoreError');
    expect(markSeenMock).toHaveBeenCalledTimes(1);
    expect(markSeenMock).toHaveBeenCalledWith('2026-12-14T08:00:00.000Z');
  });

  it('retries the same cursor and appends the older page', async () => {
    await loadFirstPageThenFailOlder(new TypeError('Failed to fetch'));
    fetchMock.mockResolvedValueOnce(
      page([item('older', '2026-12-13T08:00:00.000Z')], null)
    );

    fireEvent.click(screen.getByRole('button', { name: 'retry' }));
    await settle();

    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(fetchMock).toHaveBeenLastCalledWith('cursor-1');
    expect(screen.getByText('newest')).toBeInTheDocument();
    expect(screen.getByText('older')).toBeInTheDocument();
    expect(screen.getByRole('status')).toBeEmptyDOMElement();
  });

  it('keeps loaded rows when a refresh fails', async () => {
    const { client } = await loadFirstPageThenFailOlder(
      new ApiError('UNKNOWN', 500, false)
    );
    fetchMock.mockRejectedValueOnce(new ApiError('UNKNOWN', 500, false));
    await act(() => client.refetchQueries({ queryKey: notificationKeys.feed }));
    await settle();

    expect(screen.getByText('newest')).toBeInTheDocument();
    expect(screen.queryByTestId('activity-error')).not.toBeInTheDocument();
  });

  it('hides loaded rows behind the full error when access is lost', async () => {
    await loadFirstPageThenFailOlder(
      new ApiError('NOT_AUTHENTICATED', 401, false)
    );

    expect(screen.getByTestId('activity-error')).toBeInTheDocument();
    expect(screen.queryByText('newest')).not.toBeInTheDocument();
  });

  it.each([401, 403, 404])(
    'keeps refused rows gone when reopened during an outage (%s)',
    async (status) => {
      const { client, wrapper, unmount } = await loadFirstPageThenFailOlder(
        new ApiError('DENIED', status, false)
      );
      unmount();

      for (const fetches of [3, 4]) {
        fetchMock.mockRejectedValueOnce(new ApiError('UPSTREAM', 503, true));
        const reopened = render(<ActivityPage />, { wrapper });
        expect(screen.getByTestId('activity-error')).toBeInTheDocument();
        expect(screen.queryByText('newest')).not.toBeInTheDocument();
        await settle();
        expect(screen.getByTestId('activity-error')).toBeInTheDocument();
        expect(screen.queryByText('newest')).not.toBeInTheDocument();
        expect(fetchMock).toHaveBeenCalledTimes(fetches);
        reopened.unmount();
      }
      expect(client.getQueryData(notificationKeys.feed)).toBeUndefined();
    }
  );

  it('does not bring refused rows back when marking one read fails', async () => {
    fetchMock.mockResolvedValueOnce(page([item('newest', null)], null));
    const client = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    const wrapper = ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    );
    render(<ActivityPage />, { wrapper });
    await screen.findByText('newest');
    let failMark: (error: Error) => void = () => {};
    markReadMock.mockReturnValueOnce(
      new Promise((_, reject) => {
        failMark = reject;
      })
    );
    const { result } = renderHook(() => useMarkNotificationRead(), { wrapper });
    act(() => result.current.mutate(['newest']));
    await settle();

    fetchMock.mockRejectedValueOnce(new ApiError('DENIED', 401, false));
    await act(() => client.refetchQueries({ queryKey: notificationKeys.feed }));
    failMark(new ApiError('DENIED', 401, false));
    await settle();

    expect(markReadMock).toHaveBeenCalledTimes(1);
    expect(client.getQueryData(notificationKeys.feed)).toBeUndefined();
    expect(screen.queryByText('newest')).not.toBeInTheDocument();
  });
});
