// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '@/lib/core/errors/client';
import type { NotificationItem } from '@/lib/domain/notifications/contracts';
import { notificationKeys } from '@/lib/domain/notifications/query-keys';
import { ShareInviteRow } from '../share-invite-row';

const { acceptMock, dismissMock, markReadMock, retire, state } = vi.hoisted(
  () => ({
    acceptMock: vi.fn(),
    dismissMock: vi.fn(),
    markReadMock: vi.fn(),
    retire: vi.fn(),
    state: { pending: '' },
  })
);

vi.mock('@/hooks/social/sharing/use-meal-share-invites', () => ({
  useAcceptMealShareInvite: () => ({
    mutate: acceptMock,
    isPending: state.pending === 'accept',
  }),
  useDismissMealShareInvite: () => ({
    mutate: dismissMock,
    isPending: state.pending === 'dismiss',
  }),
  useRetireMealShareInvite: () => retire,
  useStageCheatMealShareInvite: () => ({ isPending: false }),
}));

vi.mock('@/hooks/notifications/use-notification-state', () => ({
  useMarkNotificationRead: () => ({ mutate: markReadMock }),
}));

vi.mock('sonner', () => ({
  toast: Object.assign(vi.fn(), { error: vi.fn() }),
}));

function item(overrides: Partial<NotificationItem> = {}): NotificationItem {
  return {
    id: 'n1',
    type: 'share.invite',
    actors: [
      {
        userId: 'u1',
        handle: 'minh',
        displayName: 'Minh',
        avatarSeed: null,
        avatarUrl: null,
        hasCustomAvatar: false,
      },
    ],
    actorCount: 1,
    objectType: 'invite',
    objectId: 'invite-1',
    targetType: null,
    targetId: null,
    data: { mode: 'split', portionFactor: 0.5 },
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    seenAt: null,
    readAt: null,
    invite: { status: 'pending' },
    ...overrides,
  };
}

function renderRow(notification: NotificationItem) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  return {
    client,
    ...render(<ShareInviteRow item={notification} isNew={false} />, {
      wrapper,
    }),
  };
}

/** The row's buttons only open the confirm; this answers it. */
const CONFIRM_ACTION: Record<string, string> = {
  'invite.accept': 'acceptAction',
  'invite.dismiss': 'dismissAction',
};

async function respond(
  user: ReturnType<typeof userEvent.setup>,
  label: string
) {
  await user.click(screen.getByRole('button', { name: label }));
  await user.click(screen.getByRole('button', { name: CONFIRM_ACTION[label] }));
}

describe('ShareInviteRow', () => {
  beforeEach(() => {
    acceptMock.mockReset();
    dismissMock.mockReset();
    markReadMock.mockReset();
    retire.mockReset();
    state.pending = '';
  });

  it.each(['accept', 'dismiss'])(
    'only %s indicates progress while both lock',
    (action) => {
      state.pending = action;
      renderRow(item());
      for (const name of ['accept', 'dismiss']) {
        const button = screen.getByRole('button', { name: `invite.${name}` });
        expect(button).toBeDisabled();
        expect(button).toHaveAttribute('aria-busy', String(name === action));
        expect(Boolean(button.querySelector('.animate-spin'))).toBe(
          name === action
        );
      }
    }
  );

  it('retires only the unavailable invite without marking the row read', async () => {
    const { client } = renderRow(item());
    const invalidate = vi.spyOn(client, 'invalidateQueries');
    await respond(userEvent.setup(), 'invite.dismiss');
    act(() =>
      dismissMock.mock.calls[0][1].onError(
        new ApiError('NOT_FOUND', 404, false)
      )
    );
    expect(retire).toHaveBeenCalledWith('invite-1');
    expect(markReadMock).not.toHaveBeenCalled();
    expect(invalidate).toHaveBeenCalledWith({ queryKey: notificationKeys.all });
  });

  it('offers accept and dismiss while the live invite is pending', () => {
    renderRow(item());

    expect(
      screen.getByRole('button', { name: 'invite.accept' })
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'invite.dismiss' })
    ).toBeInTheDocument();
    expect(screen.getByText('invite.modeSplit')).toBeInTheDocument();
  });

  // "Dismissed" would be a lie on a third party's card: a sender splitting the
  // meal with somebody else auto-dismisses their pending invite, and the client
  // cannot tell that apart from a self-dismiss. Only "accepted" names an act.
  it.each([
    [{ status: 'accepted' }, 'invite.status.accepted'],
    [{ status: 'dismissed' }, 'invite.status.unavailable'],
    [null, 'invite.status.unavailable'],
  ])('collapses to a chip when the invite is %o', (invite, chip) => {
    renderRow(item({ invite }));

    expect(screen.getByText(chip)).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'invite.accept' })
    ).not.toBeInTheDocument();
  });

  it('treats a missing object id as unavailable rather than a dead button', () => {
    renderRow(item({ objectId: null }));

    expect(screen.getByText('invite.status.unavailable')).toBeInTheDocument();
  });

  it('passes the object id as the invite id and refreshes activity on success', async () => {
    const user = userEvent.setup();
    const { client } = renderRow(item());
    const invalidate = vi.spyOn(client, 'invalidateQueries');

    await respond(user, 'invite.accept');

    expect(acceptMock).toHaveBeenCalledWith(
      'invite-1',
      expect.objectContaining({ onSuccess: expect.any(Function) })
    );
    acceptMock.mock.calls[0][1].onSuccess();
    markReadMock.mock.calls[0][1].onSettled();
    expect(invalidate).toHaveBeenCalledWith({
      queryKey: notificationKeys.all,
    });
  });

  it('sends a dismiss through the same guarded mutation', async () => {
    const user = userEvent.setup();
    const { client } = renderRow(item());
    const invalidate = vi.spyOn(client, 'invalidateQueries');

    await respond(user, 'invite.dismiss');

    expect(dismissMock).toHaveBeenCalledWith(
      'invite-1',
      expect.objectContaining({ onSuccess: expect.any(Function) })
    );
    dismissMock.mock.calls[0][1].onSuccess();
    markReadMock.mock.calls[0][1].onSettled();
    expect(invalidate).toHaveBeenCalledWith({
      queryKey: notificationKeys.all,
    });
  });

  // Acting on the offer is the ONLY thing that can read this row — the card is
  // not a link. Without it `readAt` stays null forever, the open aggregate
  // never closes, and a later re-share rewrites this row instead of starting a
  // fresh one beside it.
  it.each([
    ['invite.accept', () => acceptMock],
    ['invite.dismiss', () => dismissMock],
  ])(
    'marks the notification read after %s succeeds',
    async (label, getMock) => {
      const user = userEvent.setup();
      renderRow(item());

      await respond(user, label);
      getMock().mock.calls[0][1].onSuccess();

      expect(markReadMock).toHaveBeenCalledWith(
        ['n1'],
        expect.objectContaining({ onSettled: expect.any(Function) })
      );
    }
  );

  it('asks before acting, and backing out sends nothing', async () => {
    const user = userEvent.setup();
    renderRow(item());

    await user.click(screen.getByRole('button', { name: 'invite.dismiss' }));
    expect(screen.getByRole('alertdialog')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'cancel' }));

    expect(dismissMock).not.toHaveBeenCalled();
    expect(acceptMock).not.toHaveBeenCalled();
  });

  it('does not mark the row read when the mutation fails', async () => {
    const user = userEvent.setup();
    renderRow(item());

    await respond(user, 'invite.accept');
    acceptMock.mock.calls[0][1].onError();

    expect(markReadMock).not.toHaveBeenCalled();
  });
});
