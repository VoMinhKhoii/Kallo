// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ShareToCircleButton } from '@/components/logging/feed/persisted/share-buttons';
import type {
  CircleFeedEntry,
  FriendsThreadFeedPage,
} from '@/lib/actions/groups/types';
import { ApiError } from '@/lib/core/errors/client';
import { friendsThreadFeedKeys } from '@/lib/domain/social/query-keys';
import { FriendsFeed } from '../friends-feed';

const { fetchFeedMock, fetchFriends, share } = vi.hoisted(() => ({
  fetchFeedMock: vi.fn(),
  fetchFriends: vi.fn(),
  share: vi.fn(),
}));

vi.mock('@/lib/domain/social/circle-client', () => ({
  fetchFriendsThreadFeed: (cursor?: string) => fetchFeedMock(cursor),
  fetchFriendsFeedReadMarker: vi.fn(),
  fetchFriends,
  setMealShareVisibility: share,
}));
vi.mock('@/components/groups/feed/feed-entry', () => ({
  FeedEntry: ({ entry }: { entry: CircleFeedEntry }) => (
    <p>{entry.meal.shareId}</p>
  ),
}));
vi.mock('@/components/groups/add-friend-dialog', () => ({
  AddFriendDialog: ({ trigger }: { trigger: ReactNode }) => trigger,
}));
vi.mock('@/components/groups/circle-error', () => ({
  CircleError: () => <div data-testid="circle-error" />,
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

function entry(shareId: string, loggedAt: string): CircleFeedEntry {
  return { meal: { shareId, loggedAt } } as unknown as CircleFeedEntry;
}

function page(
  entries: CircleFeedEntry[],
  nextCursor: string | null
): FriendsThreadFeedPage {
  return { entries, nextCursor } as unknown as FriendsThreadFeedPage;
}

function renderFeed(
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
) {
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  return { client, ...render(<FriendsFeed />, { wrapper }) };
}

async function loadFirstPageThenFailOlder(error: unknown) {
  fetchFeedMock
    .mockResolvedValueOnce(
      page([entry('newest', '2026-12-14T08:00:00.000Z')], 'cursor-1')
    )
    .mockRejectedValueOnce(error);
  const view = renderFeed();
  await screen.findByText('newest');
  intersect();
  await settle();
  return view;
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
  fetchFeedMock.mockReset();
  fetchFriends.mockReset();
  share.mockReset();
});

describe('an empty friends feed', () => {
  it('invites the first friend when only requests are pending', async () => {
    fetchFeedMock.mockResolvedValue(page([], null));
    fetchFriends.mockResolvedValue([{ status: 'pending' }]);
    renderFeed();
    expect(
      await screen.findByRole('button', { name: 'addFriend' })
    ).toBeVisible();
    expect(screen.queryByRole('link', { name: 'openLogging' })).toBeNull();
  });

  it('guides connected friends to Logging and refreshes on the first share', async () => {
    fetchFeedMock
      .mockResolvedValueOnce(page([], null))
      .mockResolvedValue(
        page([entry('first-post', '2026-12-15T08:00:00.000Z')], null)
      );
    fetchFriends.mockResolvedValue([
      { status: 'pending' },
      { status: 'accepted' },
    ]);
    share.mockResolvedValue({ visibility: 'circle', shareId: 'first-post' });
    const { client } = renderFeed();
    const link = await screen.findByRole('link', { name: 'openLogging' });
    expect(link.getAttribute('href')).toMatch(/\/logging$/);
    expect(screen.getByText('firstShare')).toBeVisible();
    expect(screen.queryByRole('button', { name: 'addFriend' })).toBeNull();
    expect(share).not.toHaveBeenCalled();
    render(
      <QueryClientProvider client={client}>
        <ShareToCircleButton mealId="meal" share={null} />
      </QueryClientProvider>
    );
    fireEvent.click(screen.getByRole('button', { name: 'share' }));
    expect(await screen.findByText('first-post')).toBeVisible();
    expect(screen.queryByText('firstShare')).toBeNull();
  });

  it('does not load a roster to display existing posts', async () => {
    fetchFeedMock.mockResolvedValue(
      page([entry('posted', '2026-12-15T08:00:00.000Z')], null)
    );
    renderFeed();
    expect(await screen.findByText('posted')).toBeVisible();
    expect(fetchFriends).not.toHaveBeenCalled();
  });
});

describe('Circle feed older-page failure', () => {
  it('keeps loaded rows and shows an inline retry after a transient failure', async () => {
    await loadFirstPageThenFailOlder(new TypeError('Failed to fetch'));

    expect(screen.getByText('newest')).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('loadMoreError');
    expect(screen.getByRole('button', { name: 'retry' })).toBeInTheDocument();
    expect(screen.queryByTestId('circle-error')).not.toBeInTheDocument();
  });

  it('stops automatic pagination while failed, across rerenders and local cache edits', async () => {
    const { client, rerender } = await loadFirstPageThenFailOlder(
      new ApiError('UPSTREAM', 503, true)
    );
    expect(fetchFeedMock).toHaveBeenCalledTimes(2);

    intersect();
    rerender(<FriendsFeed />);
    client.setQueryData(friendsThreadFeedKeys.all, (data: unknown) => data);
    await settle();
    expect(client.getQueryState(friendsThreadFeedKeys.all)?.status).toBe(
      'success'
    );
    intersect();
    await settle();

    expect(fetchFeedMock).toHaveBeenCalledTimes(2);
    expect(screen.getByRole('status')).toHaveTextContent('loadMoreError');
    expect(screen.getByText('newest')).toBeInTheDocument();
  });

  it('retries the same cursor once and appends the older page', async () => {
    await loadFirstPageThenFailOlder(new TypeError('Failed to fetch'));
    let resolveRetry: (value: FriendsThreadFeedPage) => void = () => {};
    fetchFeedMock.mockReturnValueOnce(
      new Promise<FriendsThreadFeedPage>((resolve) => {
        resolveRetry = resolve;
      })
    );

    const retry = screen.getByRole('button', { name: 'retry' });
    fireEvent.click(retry);
    fireEvent.click(retry);

    expect(fetchFeedMock).toHaveBeenCalledTimes(3);
    expect(fetchFeedMock).toHaveBeenLastCalledWith('cursor-1');
    expect(await screen.findByText('loadingMore')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'retry' })).toBeNull();

    await act(async () => {
      resolveRetry(page([entry('older', '2026-12-13T08:00:00.000Z')], null));
    });
    await settle();

    expect(screen.getByText('newest')).toBeInTheDocument();
    expect(screen.getByText('older')).toBeInTheDocument();
    expect(screen.getByRole('status')).toBeEmptyDOMElement();
    expect(fetchFeedMock).toHaveBeenCalledTimes(3);
  });

  it('clears the failure and resumes automatic pagination after a successful refresh', async () => {
    const { client } = await loadFirstPageThenFailOlder(
      new TypeError('Failed to fetch')
    );
    fetchFeedMock
      .mockResolvedValueOnce(
        page([entry('newest', '2026-12-14T08:00:00.000Z')], 'cursor-1')
      )
      .mockResolvedValueOnce(
        page([entry('older', '2026-12-13T08:00:00.000Z')], null)
      );

    await act(() =>
      client.refetchQueries({ queryKey: friendsThreadFeedKeys.all })
    );
    await settle();
    expect(screen.getByRole('status')).toBeEmptyDOMElement();

    intersect();
    await settle();

    expect(fetchFeedMock).toHaveBeenCalledTimes(4);
    expect(fetchFeedMock).toHaveBeenLastCalledWith('cursor-1');
    expect(screen.getByText('older')).toBeInTheDocument();
  });

  it('never cancels a background refetch by auto-loading or by rapid retry taps', async () => {
    const { client } = await loadFirstPageThenFailOlder(
      new TypeError('Failed to fetch')
    );
    let resolveRefetch: (value: FriendsThreadFeedPage) => void = () => {};
    fetchFeedMock.mockReturnValueOnce(
      new Promise<FriendsThreadFeedPage>((resolve) => {
        resolveRefetch = resolve;
      })
    );

    let refetched: Promise<void> = Promise.resolve();
    act(() => {
      refetched = client.refetchQueries({
        queryKey: friendsThreadFeedKeys.all,
      });
    });
    await settle();
    const retry = screen.getByRole('button', { name: 'retry' });
    fireEvent.click(retry);
    fireEvent.click(retry);
    intersect();
    await settle();
    expect(fetchFeedMock).toHaveBeenCalledTimes(3);

    await act(async () => {
      resolveRefetch(
        page([entry('fresh', '2026-12-14T09:00:00.000Z')], 'cursor-2')
      );
      await refetched;
    });
    await settle();

    expect(screen.getByText('fresh')).toBeInTheDocument();
    expect(client.getQueryState(friendsThreadFeedKeys.all)?.status).toBe(
      'success'
    );
    expect(fetchFeedMock).toHaveBeenCalledTimes(3);

    fetchFeedMock.mockResolvedValueOnce(
      page([entry('older', '2026-12-13T08:00:00.000Z')], null)
    );
    intersect();
    await settle();
    expect(fetchFeedMock).toHaveBeenLastCalledWith('cursor-2');
    expect(screen.getByText('older')).toBeInTheDocument();
  });

  it('keeps loaded rows when a later refresh fails', async () => {
    const { client } = await loadFirstPageThenFailOlder(
      new TypeError('Failed to fetch')
    );
    fetchFeedMock.mockRejectedValueOnce(new TypeError('Failed to fetch'));

    await act(() =>
      client.refetchQueries({ queryKey: friendsThreadFeedKeys.all })
    );
    await settle();

    expect(screen.getByText('newest')).toBeInTheDocument();
    expect(screen.queryByTestId('circle-error')).not.toBeInTheDocument();
  });

  it('keeps loaded rows after a failure the server could not describe', async () => {
    await loadFirstPageThenFailOlder(new ApiError('UNKNOWN', 500, false));

    expect(screen.getByText('newest')).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('loadMoreError');
    expect(screen.queryByTestId('circle-error')).not.toBeInTheDocument();
  });

  it('drops loaded rows when a refresh is refused, and an outage does not bring them back', async () => {
    fetchFeedMock
      .mockResolvedValueOnce(
        page([entry('newest', '2026-12-14T08:00:00.000Z')], null)
      )
      .mockRejectedValueOnce(new ApiError('UNAUTHORIZED', 401, false))
      .mockRejectedValueOnce(new ApiError('UPSTREAM', 503, true))
      .mockResolvedValueOnce(
        page([entry('fresh', '2026-12-14T09:00:00.000Z')], null)
      );
    const { client } = renderFeed();
    await screen.findByText('newest');
    const refresh = async () => {
      await act(() =>
        client.refetchQueries({ queryKey: friendsThreadFeedKeys.all })
      );
      await settle();
    };

    await refresh();
    expect(screen.getByTestId('circle-error')).toBeInTheDocument();
    expect(screen.queryByText('newest')).not.toBeInTheDocument();
    await refresh();
    expect(screen.getByTestId('circle-error')).toBeInTheDocument();
    expect(screen.queryByText('newest')).not.toBeInTheDocument();
    await refresh();
    expect(screen.getByText('fresh')).toBeInTheDocument();
    expect(screen.queryByTestId('circle-error')).not.toBeInTheDocument();
  });

  it('returns to the inline failure when the retry fails again', async () => {
    await loadFirstPageThenFailOlder(new TypeError('Failed to fetch'));
    fetchFeedMock.mockRejectedValueOnce(new TypeError('Failed to fetch'));

    fireEvent.click(screen.getByRole('button', { name: 'retry' }));
    await settle();

    expect(screen.getByText('newest')).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('loadMoreError');
    expect(fetchFeedMock).toHaveBeenCalledTimes(3);
  });

  it.each([
    ['forbidden', new ApiError('FORBIDDEN', 403, false)],
    ['not found', new ApiError('NOT_FOUND', 404, false)],
  ])(
    'hides loaded rows behind the full error when access is lost (%s)',
    async (_, error) => {
      const { client } = await loadFirstPageThenFailOlder(error);

      expect(screen.getByTestId('circle-error')).toBeInTheDocument();
      expect(screen.queryByText('newest')).not.toBeInTheDocument();

      client.setQueryData(friendsThreadFeedKeys.all, (data: unknown) => data);
      await settle();
      expect(client.getQueryData(friendsThreadFeedKeys.all)).toBeUndefined();

      expect(screen.getByTestId('circle-error')).toBeInTheDocument();
      expect(screen.queryByText('newest')).not.toBeInTheDocument();
    }
  );
});

describe('Circle feed reopened after a refusal', () => {
  const outage = () => new ApiError('UPSTREAM', 503, true);
  const firstPage = () =>
    page([entry('newest', '2026-12-14T08:00:00.000Z')], 'cursor-1');

  async function refresh(client: QueryClient) {
    await act(() =>
      client.refetchQueries({ queryKey: friendsThreadFeedKeys.all })
    );
    await settle();
  }

  it.each([
    [401, 'refresh'],
    [403, 'refresh'],
    [404, 'refresh'],
    [401, 'older page'],
    [403, 'older page'],
    [404, 'older page'],
  ])(
    'keeps the posts gone through outages after a %s on a %s',
    async (status, via) => {
      fetchFeedMock
        .mockResolvedValueOnce(firstPage())
        .mockRejectedValueOnce(new ApiError('DENIED', status, false));
      const { client, unmount } = renderFeed();
      await screen.findByText('newest');
      if (via === 'refresh') await refresh(client);
      else {
        intersect();
        await settle();
      }
      expect(client.getQueryData(friendsThreadFeedKeys.all)).toBeUndefined();
      unmount();

      for (const fetches of [3, 4]) {
        fetchFeedMock.mockRejectedValueOnce(outage());
        const reopened = renderFeed(client);
        expect(screen.getByTestId('circle-error')).toBeInTheDocument();
        expect(screen.queryByText('newest')).not.toBeInTheDocument();
        await settle();
        intersect();
        await settle();
        expect(screen.getByTestId('circle-error')).toBeInTheDocument();
        expect(screen.queryByText('newest')).not.toBeInTheDocument();
        expect(fetchFeedMock).toHaveBeenCalledTimes(fetches);
        reopened.unmount();
      }

      fetchFeedMock.mockResolvedValueOnce(
        page([entry('fresh', '2026-12-14T09:00:00.000Z')], null)
      );
      renderFeed(client);
      expect(await screen.findByText('fresh')).toBeInTheDocument();
      expect(fetchFeedMock).toHaveBeenLastCalledWith(undefined);
      expect(screen.queryByText('newest')).not.toBeInTheDocument();
      expect(screen.queryByTestId('circle-error')).not.toBeInTheDocument();
    }
  );

  it('drops the posts when the refusal lands after leaving', async () => {
    let refuse: (error: Error) => void = () => {};
    fetchFeedMock.mockResolvedValueOnce(firstPage()).mockReturnValueOnce(
      new Promise((_, reject) => {
        refuse = reject;
      })
    );
    const { client, unmount } = renderFeed();
    await screen.findByText('newest');
    act(() => {
      void client.refetchQueries({ queryKey: friendsThreadFeedKeys.all });
    });
    unmount();
    refuse(new ApiError('DENIED', 403, false));
    await settle();

    expect(client.getQueryData(friendsThreadFeedKeys.all)).toBeUndefined();
    expect(fetchFeedMock).toHaveBeenCalledTimes(2);
  });

  it('does not repeat a refused read under the default retries', async () => {
    fetchFeedMock
      .mockResolvedValueOnce(firstPage())
      .mockRejectedValue(new ApiError('DENIED', 403, false));
    const { client } = renderFeed(new QueryClient());
    await screen.findByText('newest');
    await refresh(client);

    expect(screen.getByTestId('circle-error')).toBeInTheDocument();
    expect(fetchFeedMock).toHaveBeenCalledTimes(2);
  });

  it('still repeats an outage as often as the client asks', async () => {
    fetchFeedMock
      .mockRejectedValueOnce(outage())
      .mockRejectedValueOnce(outage())
      .mockResolvedValueOnce(firstPage());
    renderFeed(
      new QueryClient({
        defaultOptions: { queries: { retry: 2, retryDelay: 0 } },
      })
    );

    expect(await screen.findByText('newest')).toBeInTheDocument();
    expect(fetchFeedMock).toHaveBeenCalledTimes(3);
  });

  it('keeps the posts when only outages came before leaving', async () => {
    fetchFeedMock
      .mockResolvedValueOnce(firstPage())
      .mockRejectedValueOnce(outage())
      .mockRejectedValueOnce(outage());
    const { client, unmount } = renderFeed();
    await screen.findByText('newest');
    await refresh(client);
    unmount();
    renderFeed(client);
    await settle();

    expect(screen.getByText('newest')).toBeInTheDocument();
    expect(screen.queryByTestId('circle-error')).not.toBeInTheDocument();
  });
});
