// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, expect, it, vi } from 'vitest';
import { FriendsFeed } from '@/components/groups/friends-feed';
import { MealInvites } from '@/components/groups/meal-invites/meal-invites';
import { ViewSwitcher } from '@/components/groups/navigation/view-switcher';
import { CircleOutageProvider } from '@/components/groups/outage/circle-outage-provider';
import { ShareThread } from '@/components/groups/share-thread/share-thread';
import { ApiError } from '@/lib/core/errors/client';
import {
  friendsThreadFeedKeys,
  mealShareInvitesKeys,
} from '@/lib/domain/social/query-keys';

const reads = vi.hoisted(() => ({
  feed: vi.fn(),
  groups: vi.fn(),
  invites: vi.fn(),
  marker: vi.fn(),
  thread: vi.fn(),
}));

vi.mock('@/lib/domain/social/circle-client', async (original) => ({
  ...(await original<object>()),
  fetchFriendsThreadFeed: reads.feed,
  fetchFriendsFeedReadMarker: reads.marker,
  fetchMealShareInvites: reads.invites,
  fetchShareThread: reads.thread,
}));
vi.mock('@/lib/domain/social/chat/client', async (original) => ({
  ...(await original<object>()),
  fetchMyChatGroups: reads.groups,
}));
vi.mock('@/i18n/navigation', () => ({
  usePathname: () => '/circle',
  Link: (props: React.ComponentProps<'a'>) => <a {...props} />,
}));
vi.mock('@/components/groups/navigation/circle-feed-link', () => ({
  CircleFeedLink: (props: React.ComponentProps<'a'>) => <a {...props} />,
}));
vi.mock('@/components/groups/add-friend-dialog', () => ({
  AddFriendDialog: () => null,
}));
vi.mock('@/components/groups/feed/feed-entry', () => ({
  FeedEntry: ({ entry }: { entry: { meal: { shareId: string } } }) => (
    <p>{entry.meal.shareId}</p>
  ),
}));
vi.mock('@/components/groups/meal-invites/invite-deck', () => ({
  InviteDeck: ({ invites }: { invites: { id: string }[] }) =>
    invites.map(({ id }) => <p key={id}>{id}</p>),
}));
vi.mock('@/components/shared/surface-state/surface-illustration', () => ({
  SurfaceIllustration: () => null,
}));

const FEED = {
  entries: [{ meal: { shareId: 'post', loggedAt: '2026-12-14T08:00:00Z' } }],
  nextCursor: null,
};
const GROUPS = [{ id: 'g1', kind: 'group', title: 'Lunch', unread: false }];
const offline = () => new Error('offline');

let client: QueryClient;

function renderCircle(page = <FriendsFeed />) {
  render(
    <QueryClientProvider client={client}>
      <CircleOutageProvider>
        <ViewSwitcher />
        <MealInvites />
        {page}
      </CircleOutageProvider>
    </QueryClientProvider>
  );
}

async function settledRetry() {
  await screen.findByRole('alert');
  await waitFor(() => expect(client.isFetching()).toBe(0));
  return screen.getByRole('button', { name: 'retry' });
}

beforeEach(() => {
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  for (const read of Object.values(reads)) {
    read.mockReset().mockRejectedValue(offline());
  }
});

it.each([
  ['the feed', <FriendsFeed key="feed" />, reads.feed],
  ['a post', <ShareThread key="post" shareId="s1" />, reads.thread],
] as const)(
  'covers a full outage of %s with one retry for every failed read',
  async (_, page, read) => {
    const user = userEvent.setup();
    renderCircle(page);
    const retry = await settledRetry();
    expect(screen.getAllByRole('button', { name: 'retry' })).toHaveLength(1);
    expect(screen.queryByText('loadError')).not.toBeInTheDocument();

    const all = [read, reads.groups, reads.invites, reads.marker];
    const before = all.map((fn) => fn.mock.calls.length);
    await user.click(retry);
    await waitFor(() => expect(client.isFetching()).toBe(0));
    expect(all.map((fn) => fn.mock.calls.length)).toEqual(
      before.map((calls) => calls + 1)
    );
    expect(screen.getAllByRole('button', { name: 'retry' })).toHaveLength(1);
  }
);

it('spins only the page retry, then names whatever still fails', async () => {
  const user = userEvent.setup();
  renderCircle();
  const retry = await settledRetry();

  const invites = Promise.withResolvers<never>();
  const feed = Promise.withResolvers<typeof FEED>();
  reads.feed.mockReturnValueOnce(feed.promise);
  reads.groups.mockResolvedValue(GROUPS);
  reads.invites.mockReturnValueOnce(invites.promise);
  await user.click(retry);

  const busy = screen.getByRole('button', { name: 'retry' });
  expect(busy).toHaveAttribute('aria-busy', 'true');
  await user.click(busy);
  expect(reads.feed).toHaveBeenCalledTimes(2);

  await act(async () => feed.resolve(FEED));
  expect(await screen.findByText('post')).toBeInTheDocument();
  expect(screen.queryByText('loadError')).not.toBeInTheDocument();

  await act(async () => invites.reject(offline()));
  expect(await screen.findByText('loadError')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'retry' })).toHaveAttribute(
    'aria-busy',
    'false'
  );
  expect(screen.getByRole('link', { name: 'Lunch' })).toBeInTheDocument();
});

it('leaves the small retries in place while posts are on screen', async () => {
  reads.feed.mockResolvedValue(FEED);
  renderCircle();

  expect(await screen.findByText('post')).toBeInTheDocument();
  await waitFor(() =>
    expect(screen.getAllByRole('button', { name: 'retry' })).toHaveLength(2)
  );
});

it('keeps waiting invites usable during the outage and drops them on refusal', async () => {
  client.setQueryData(mealShareInvitesKeys.all, [{ id: 'invite' }], {
    updatedAt: 1,
  });
  renderCircle();
  await screen.findByRole('button', { name: 'retry' });
  await waitFor(() => expect(client.isFetching()).toBe(0));
  expect(screen.getByText('invite')).toBeInTheDocument();
  expect(screen.getAllByRole('button', { name: 'retry' })).toHaveLength(1);

  reads.invites.mockRejectedValueOnce(new ApiError('UNAUTHORIZED', 401, false));
  await act(() =>
    client.refetchQueries({ queryKey: mealShareInvitesKeys.all })
  );
  await waitFor(() =>
    expect(screen.queryByText('invite')).not.toBeInTheDocument()
  );
  expect(client.getQueryState(friendsThreadFeedKeys.all)?.status).toBe('error');
});
