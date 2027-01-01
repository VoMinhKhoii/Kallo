// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { CircleFeedEntry } from '@/lib/actions/groups/types';
import { ApiError } from '@/lib/core/errors/client';
import { chatGroupsKeys } from '@/lib/domain/social/query-keys';
import en from '@/messages/en/groups.json';
import viGroups from '@/messages/vi/groups.json';
import { GroupFeed } from '../group-feed';
import { GroupLeaveButton } from '../info/group-leave-button';

vi.unmock('next-intl');

const { fetchFeed, fetchDetail, fetchList, leaveGroup, navigation } =
  vi.hoisted(() => ({
    fetchFeed: vi.fn(),
    fetchDetail: vi.fn(),
    fetchList: vi.fn(),
    leaveGroup: vi.fn(),
    navigation: { pathname: '/circle', push: vi.fn() },
  }));

vi.mock('@/i18n/navigation', () => ({
  usePathname: () => navigation.pathname,
  useRouter: () => navigation,
  Link: ({ href, children }: { href: string; children: React.ReactNode }) => (
    <a href={href}>{children}</a>
  ),
}));

vi.mock('@/lib/domain/social/chat/client', () => ({
  fetchGroupMealFeed: (groupId: string, before?: string) =>
    fetchFeed(groupId, before),
  fetchChatGroup: fetchDetail,
  fetchMyChatGroups: fetchList,
  leaveGroup,
}));
vi.mock('@/components/groups/feed/feed-entry', () => ({
  FeedEntry: ({ entry }: { entry: CircleFeedEntry }) => (
    <p>{entry.meal.shareId}</p>
  ),
}));
const ID = '2eaefa61-9c00-4b47-9e9b-e70670a639e9';
const GONE = 'This group is no longer available.';
const COPY = { en, vi: viGroups };
const emptyPage = { entries: [], nextCursor: null };
const postPage = {
  entries: [{ meal: { shareId: 'post', loggedAt: '2026-12-14T08:00:00Z' } }],
  nextCursor: 'cursor-1',
};
const detail = { id: ID, kind: 'group', name: 'Lunch club', members: [] };
const refusal = (status: number) =>
  new ApiError(status === 404 ? 'NOT_FOUND' : 'FORBIDDEN', status, false);
const outage = () => new ApiError('UPSTREAM', 503, true);

let intersect = () => {};

function renderFeed(
  retry: boolean | number = false,
  locale: keyof typeof COPY = 'en',
  client = new QueryClient({ defaultOptions: { queries: { retry } } })
) {
  const view = render(
    <NextIntlClientProvider
      locale={locale}
      messages={{ groups: COPY[locale] }}
      timeZone="UTC"
    >
      <QueryClientProvider client={client}>
        <GroupFeed groupId={ID} />
      </QueryClientProvider>
    </NextIntlClientProvider>
  );
  return Object.assign(client, { leave: view.unmount });
}

async function settle() {
  await act(() => new Promise((resolve) => setTimeout(resolve, 0)));
}

const refetchFeed = (client: QueryClient) =>
  act(async () => {
    await client.refetchQueries({ queryKey: chatGroupsKeys.feed(ID) });
    await new Promise((resolve) => setTimeout(resolve, 0));
  });

beforeEach(() => {
  fetchFeed.mockReset().mockResolvedValue(emptyPage);
  fetchDetail.mockReset().mockResolvedValue(detail);
  fetchList.mockReset().mockResolvedValue([]);
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      constructor(callback: IntersectionObserverCallback) {
        intersect = () =>
          callback(
            [{ isIntersecting: true } as IntersectionObserverEntry],
            {} as IntersectionObserver
          );
      }
      observe() {}
      unobserve() {}
      disconnect() {}
    }
  );
});

afterEach(() => vi.unstubAllGlobals());

describe('leaving from group settings', () => {
  const other = '982321f5-7320-4647-8fa6-abc73d0ce52f';
  it.each([ID, other, 'all'])(
    'only exits the feed being left from %s',
    async (selection) => {
      const client = new QueryClient();
      const list = chatGroupsKeys.list(0);
      client.setQueryData(list, [{ id: ID }, { id: other }]);
      navigation.pathname =
        selection === 'all' ? '/circle' : `/circle/g/${selection}`;
      navigation.push.mockClear();
      leaveGroup.mockReset().mockResolvedValue(undefined);
      render(
        <NextIntlClientProvider
          locale="en"
          messages={{ groups: en }}
          timeZone="UTC"
        >
          <QueryClientProvider client={client}>
            <GroupLeaveButton
              group={{ ...detail, kind: 'group', myRole: 'member' }}
            />
          </QueryClientProvider>
        </NextIntlClientProvider>
      );
      fireEvent.click(screen.getByRole('button', { name: 'Leave group' }));
      expect(leaveGroup).not.toHaveBeenCalled();
      fireEvent.click(
        within(screen.getByRole('alertdialog')).getByRole('button', {
          name: 'Leave group',
        })
      );
      await waitFor(() =>
        expect(leaveGroup).toHaveBeenCalledWith(ID, undefined)
      );
      await settle();
      if (selection === ID)
        expect(navigation.push).toHaveBeenCalledWith('/circle');
      else expect(navigation.push).not.toHaveBeenCalled();
      expect(client.getQueryData(list)).toEqual([{ id: other }]);
    }
  );
});

describe('a group that is gone', () => {
  it.each([403, 404])('offers only the way back on %s', async (status) => {
    fetchFeed.mockRejectedValue(refusal(status));
    renderFeed();

    expect(await screen.findByText(GONE)).toBeVisible();
    expect(
      screen.getByRole('link', { name: 'Back to Circle' })
    ).toHaveAttribute('href', '/circle');
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('says so on the first refusal instead of after the retries', async () => {
    fetchFeed.mockRejectedValue(refusal(404));
    renderFeed(3);

    expect(await screen.findByText(GONE)).toBeVisible();
    expect(fetchFeed).toHaveBeenCalledTimes(1);
  });

  it('hides loaded posts when the group details refuse access', async () => {
    fetchFeed.mockResolvedValue(postPage);
    fetchDetail.mockRejectedValue(refusal(404));
    renderFeed();

    expect(await screen.findByText(GONE)).toBeVisible();
    expect(screen.queryByText('post')).not.toBeInTheDocument();
  });

  it('hides loaded posts when an older page refuses access', async () => {
    fetchFeed
      .mockResolvedValueOnce(postPage)
      .mockRejectedValueOnce(refusal(404));
    renderFeed();
    await screen.findByText('post');
    act(() => intersect());

    expect(await screen.findByText(GONE)).toBeVisible();
    expect(screen.queryByText('post')).not.toBeInTheDocument();
  });

  it('stays gone through an outage and returns after a clean read', async () => {
    fetchFeed.mockRejectedValueOnce(refusal(404));
    const client = renderFeed();
    await screen.findByText(GONE);

    fetchFeed.mockRejectedValueOnce(outage());
    await refetchFeed(client);
    expect(screen.getByText(GONE)).toBeVisible();

    fetchFeed.mockResolvedValueOnce(postPage);
    await refetchFeed(client);
    expect(screen.getByText('post')).toBeVisible();
    expect(screen.queryByText(GONE)).not.toBeInTheDocument();
  });

  it.each([
    ['an outage', outage()],
    ['a lost connection', new TypeError('Failed to fetch')],
    ['an expired session', new ApiError('UNAUTHORIZED', 401, false)],
    ['an unreadable failure', new ApiError('UNKNOWN', 500, false)],
  ])('keeps Try again for %s', async (_, error) => {
    fetchFeed.mockRejectedValue(error);
    renderFeed();

    expect(
      await screen.findByRole('button', { name: 'Try again' })
    ).toBeVisible();
    expect(screen.queryByText(GONE)).not.toBeInTheDocument();
  });
});

describe('a refused group reopened during an outage', () => {
  it.each([
    ['feed', 401],
    ['feed', 403],
    ['feed', 404],
    ['details', 401],
    ['details', 403],
    ['details', 404],
  ])(
    'has no posts or details left once the %s answered %s',
    async (read, status) => {
      fetchFeed.mockResolvedValue(postPage);
      const client = renderFeed();
      await screen.findByText('post');
      expect(client.getQueryData(chatGroupsKeys.detail(ID))).toEqual(detail);

      const denied = new ApiError('DENIED', status, false);
      const [fetch, queryKey] =
        read === 'feed'
          ? [fetchFeed, chatGroupsKeys.feed(ID)]
          : [fetchDetail, chatGroupsKeys.detail(ID)];
      fetch.mockRejectedValueOnce(denied);
      await act(() => client.refetchQueries({ queryKey, exact: true }));
      await settle();
      expect(client.getQueryData(chatGroupsKeys.feed(ID))).toBeUndefined();
      expect(client.getQueryData(chatGroupsKeys.detail(ID))).toBeUndefined();
      expect(screen.queryByText('post')).not.toBeInTheDocument();
      client.leave();

      fetchFeed.mockRejectedValue(outage());
      fetchDetail.mockRejectedValue(outage());
      for (const _ of [1, 2]) {
        fetchFeed.mockClear();
        fetchDetail.mockClear();
        const { leave } = renderFeed(false, 'en', client);
        expect(screen.queryByText('post')).not.toBeInTheDocument();
        await settle();
        expect(screen.getByRole('button', { name: 'Try again' })).toBeVisible();
        expect(screen.queryByText('post')).not.toBeInTheDocument();
        expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
        expect(fetchFeed).toHaveBeenCalledTimes(1);
        expect(fetchDetail).toHaveBeenCalledTimes(1);
        leave();
      }
    }
  );

  it('ignores posts that arrive after the details refused access', async () => {
    let deliver: (value: typeof postPage) => void = () => {};
    fetchFeed.mockReturnValueOnce(
      new Promise((resolve) => {
        deliver = resolve;
      })
    );
    fetchDetail.mockRejectedValue(refusal(404));
    const client = renderFeed();
    await screen.findByText(GONE);
    deliver(postPage);
    await settle();

    expect(client.getQueryData(chatGroupsKeys.feed(ID))).toBeUndefined();
    expect(screen.getByText(GONE)).toBeVisible();
    expect(fetchFeed).toHaveBeenCalledTimes(1);
  });

  it('asks each read once more when access comes back', async () => {
    fetchFeed.mockResolvedValue(postPage);
    fetchDetail.mockRejectedValueOnce(refusal(404));
    const client = renderFeed();
    await screen.findByText(GONE);
    await settle();
    fetchFeed.mockClear();
    fetchDetail.mockClear();

    await act(() =>
      client.refetchQueries({
        queryKey: chatGroupsKeys.detail(ID),
        exact: true,
      })
    );

    expect(await screen.findByText('post')).toBeVisible();
    expect(client.getQueryData(chatGroupsKeys.detail(ID))).toEqual(detail);
    expect(fetchFeed).toHaveBeenCalledTimes(1);
    expect(fetchDetail).toHaveBeenCalledTimes(1);
  });

  it('keeps its posts through an outage alone', async () => {
    fetchFeed.mockResolvedValueOnce(postPage);
    const client = renderFeed();
    await screen.findByText('post');
    fetchFeed.mockRejectedValue(outage());
    fetchDetail.mockRejectedValue(outage());
    await refetchFeed(client);
    client.leave();
    renderFeed(false, 'en', client);
    await settle();

    expect(screen.getByText('post')).toBeVisible();
  });
});

describe('an empty group', () => {
  it.each([
    ['en', 'Nothing has been shared in Lunch club yet.'],
    ['vi', 'Chưa có gì được chia sẻ trong Lunch club.'],
  ] as const)(
    'borrows the tab name when the details fail (%s)',
    async (locale, sentence) => {
      fetchDetail.mockRejectedValue(outage());
      fetchList.mockResolvedValue([
        { id: 'other', kind: 'group', title: 'Runners' },
        { id: ID, kind: 'group', title: 'Lunch club' },
      ]);
      renderFeed(false, locale);

      expect(await screen.findByText(sentence)).toBeVisible();
    }
  );

  it.each([
    ['en', 'Nothing has been shared in this group yet.'],
    ['vi', 'Chưa có gì được chia sẻ trong nhóm này.'],
  ] as const)(
    'stays generic when no name is known (%s)',
    async (locale, sentence) => {
      fetchDetail.mockRejectedValue(outage());
      fetchList.mockRejectedValue(outage());
      renderFeed(false, locale);

      expect(await screen.findByText(sentence)).toBeVisible();
    }
  );

  it('does not claim emptiness when the feed itself failed', async () => {
    fetchFeed.mockRejectedValue(outage());
    renderFeed();

    await screen.findByRole('button', { name: 'Try again' });
    expect(
      screen.queryByText(/Nothing has been shared/)
    ).not.toBeInTheDocument();
  });
});
