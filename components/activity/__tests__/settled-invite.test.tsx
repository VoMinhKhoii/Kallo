// @vitest-environment jsdom
import {
  type InfiniteData,
  QueryClient,
  QueryClientProvider,
} from '@tanstack/react-query';
import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '@/lib/core/errors/client';
import type {
  NotificationFeedPage,
  NotificationItem,
} from '@/lib/domain/notifications/contracts';
import { notificationKeys } from '@/lib/domain/notifications/query-keys';
import { ActivityPage } from '../activity-page';

const { accept, dismiss, fetchFeed, markRead } = vi.hoisted(() => ({
  accept: vi.fn(),
  dismiss: vi.fn(),
  fetchFeed: vi.fn(),
  markRead: vi.fn(),
}));

vi.mock('@/lib/domain/social/circle-client', () => ({
  acceptMealShareInvite: accept,
  dismissMealShareInvite: dismiss,
  fetchMealShareInvites: vi.fn(),
  stageCheatMealShareInvite: vi.fn(),
}));
vi.mock('@/lib/domain/notifications/client', () => ({
  fetchNotifications: fetchFeed,
  postMarkNotificationsRead: markRead,
  postMarkNotificationsSeen: vi.fn(),
}));
vi.mock('sonner', () => ({
  toast: Object.assign(vi.fn(), { error: vi.fn() }),
}));
vi.stubGlobal(
  'IntersectionObserver',
  class {
    observe() {}
    unobserve() {}
    disconnect() {}
  }
);

const EARLY = '2026-12-19T01:00:00.000Z';
const LATE = '2026-12-19T02:00:00.000Z';

function offer(
  id: string,
  inviteId: string,
  overrides: Partial<NotificationItem> = {}
): NotificationItem {
  return {
    id,
    type: 'share.invite',
    actors: [],
    actorCount: 1,
    objectType: 'invite',
    objectId: inviteId,
    targetType: null,
    targetId: null,
    data: { mode: 'copy' },
    createdAt: EARLY,
    updatedAt: EARLY,
    seenAt: EARLY,
    readAt: null,
    invite: { status: 'pending' },
    ...overrides,
  };
}

const feedOf = (
  ...items: NotificationItem[]
): InfiniteData<NotificationFeedPage> => ({
  pages: [{ items, nextCursor: null, unseenCount: 0 }],
  pageParams: [undefined],
});

function renderActivity(...items: NotificationItem[]) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  client.setQueryData(notificationKeys.feed, feedOf(...items));
  const tree = (
    <QueryClientProvider client={client}>
      <ActivityPage />
    </QueryClientProvider>
  );
  const view = render(tree);
  const arrive = (...next: NotificationItem[]) =>
    act(async () => {
      client.setQueryData(notificationKeys.feed, feedOf(...next));
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
  return { ...view, tree, arrive };
}

async function respond(action: 'accept' | 'dismiss', index = 0) {
  const user = userEvent.setup();
  await user.click(
    screen.getAllByRole('button', { name: `invite.${action}` })[index]
  );
  await user.click(
    within(screen.getByRole('alertdialog')).getByRole('button', {
      name: `${action}Action`,
    })
  );
}

const offers = () => screen.queryAllByRole('button', { name: 'invite.accept' });

beforeEach(() => {
  accept.mockReset().mockResolvedValue({});
  dismiss.mockReset().mockResolvedValue({ success: true });
  markRead.mockReset().mockResolvedValue({ read: 1 });
  fetchFeed.mockReset().mockReturnValue(new Promise(() => {}));
});

describe('an invite answered in Activity', () => {
  it.each([
    ['accept', 'invite.status.accepted'],
    ['dismiss', 'invite.status.unavailable'],
  ] as const)(
    'retires after %s while the refresh stalls',
    async (action, label) => {
      const { arrive, tree, unmount } = renderActivity(offer('n1', 'a'));
      await respond(action);

      expect(await screen.findByText(label)).toBeVisible();
      expect(offers()).toHaveLength(0);
      await waitFor(() => expect(fetchFeed).toHaveBeenCalled());

      await arrive(offer('n2', 'b', { createdAt: LATE }), offer('n1', 'a'));
      expect(screen.getByText(label)).toBeVisible();
      expect(offers()).toHaveLength(1);

      unmount();
      render(tree);
      expect(screen.getByText(label)).toBeVisible();
    }
  );

  it('retires every row that carries the same invite', async () => {
    renderActivity(
      offer('n2', 'a', { createdAt: LATE }),
      offer('n1', 'a'),
      offer('n3', 'b')
    );
    await respond('dismiss', 1);

    await waitFor(() =>
      expect(screen.getAllByText('invite.status.unavailable')).toHaveLength(2)
    );
    expect(offers()).toHaveLength(1);
  });

  it('keeps the old invite retired when a new one replaces it mid-request', async () => {
    let finish = (_: unknown) => {};
    dismiss.mockReturnValue(
      new Promise((resolve) => {
        finish = resolve;
      })
    );
    const { arrive } = renderActivity(offer('n1', 'a'));
    await respond('dismiss');
    await waitFor(() => expect(dismiss).toHaveBeenCalledWith('a'));

    await arrive(offer('n1', 'b', { createdAt: LATE }));
    expect(offers()[0]).toBeEnabled();
    await act(async () => finish({ success: true }));
    expect(offers()).toHaveLength(1);

    await arrive(offer('n1', 'a'));
    expect(screen.getByText('invite.status.unavailable')).toBeVisible();
    expect(offers()).toHaveLength(0);
  });

  it('reopens when the sender offers the same invite again', async () => {
    const { arrive } = renderActivity(offer('n1', 'a'));
    await respond('dismiss');
    await screen.findByText('invite.status.unavailable');

    await arrive(offer('n2', 'a', { createdAt: LATE }), offer('n1', 'a'));

    expect(offers()).toHaveLength(1);
    expect(screen.getAllByText('invite.status.unavailable')).toHaveLength(1);
  });

  it('retires an invite the server says is gone', async () => {
    dismiss.mockRejectedValue(new ApiError('NOT_FOUND', 404, false));
    renderActivity(offer('n1', 'a'));
    await respond('dismiss');

    expect(await screen.findByText('invite.status.unavailable')).toBeVisible();
    expect(markRead).not.toHaveBeenCalled();
  });

  it('keeps a later offer actionable when the old one returns 404', async () => {
    const old = Promise.withResolvers<never>();
    dismiss.mockReturnValue(old.promise);
    const { arrive } = renderActivity(offer('n1', 'a'));
    await respond('dismiss');
    await waitFor(() => expect(dismiss).toHaveBeenCalledWith('a'));
    await arrive(offer('n2', 'a', { createdAt: LATE }), offer('n1', 'a'));

    await act(async () => old.reject(new ApiError('NOT_FOUND', 404, false)));

    await waitFor(() =>
      expect(screen.getAllByText('invite.status.unavailable')).toHaveLength(1)
    );
    expect(offers()).toHaveLength(1);
  });

  it('leaves the offer open after a failed request', async () => {
    dismiss.mockRejectedValue(new ApiError('UPSTREAM', 503, true));
    renderActivity(offer('n1', 'a'));
    await respond('dismiss');

    await waitFor(() => expect(offers()[0]).toBeEnabled());
    expect(screen.queryByText('invite.status.unavailable')).toBeNull();
  });
});
