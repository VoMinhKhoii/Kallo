// @vitest-environment jsdom
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';
import { GroupMembersList } from '@/components/groups/info/group-members-list';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import type { CircleMember } from '@/lib/actions/groups/types';
import { ApiError } from '@/lib/core/errors/client';
import { CircleList } from '../circle-list';

const requestChange = vi.fn();
vi.mock('@/hooks/profile/use-profile', () => ({
  useMyProfile: () => ({ data: { userId: 'me' } }),
}));
vi.mock('@/hooks/social/circle/use-chat-groups', () => ({
  useRemoveGroupMember: () => ({ mutate: vi.fn(), isPending: false }),
}));
const blockMutate = vi.fn();
const removeMutate = vi.fn();
const mutations = { blocked: false };
const friendsQuery = {
  data: undefined as CircleMember[] | undefined,
  error: null as unknown,
  isError: false,
  isFetching: false,
  errorUpdateCount: 0,
  refetch: vi.fn(),
};

vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn() } }));
vi.mock('@/hooks/social/circle/use-friends', () => ({
  useFriendRequest: () => ({ mutate: requestChange, isPending: false }),
  useFriends: () => friendsQuery,
  useBlockFriend: () => ({
    mutate: blockMutate,
    isSuccess: mutations.blocked,
  }),
  useRemoveFriend: () => ({ mutate: removeMutate, isSuccess: false }),
  useReportFriend: () => ({ mutate: vi.fn() }),
}));
vi.mock('@/components/groups/circle-error', () => ({
  CircleError: ({
    title,
    isRetrying,
    onRetry,
  }: {
    title: string;
    isRetrying: boolean;
    onRetry: () => void;
  }) => (
    <button type="button" aria-busy={isRetrying} onClick={onRetry}>
      {title}
    </button>
  ),
}));

function friend(id: string, name: string): CircleMember {
  return {
    friendshipId: `f-${id}`,
    status: 'accepted',
    direction: null,
    profile: {
      userId: `u-${id}`,
      handle: name.toLowerCase(),
      displayName: name,
      avatarUrl: null,
    } as CircleMember['profile'],
  };
}

beforeEach(() => {
  requestChange.mockReset();
  blockMutate.mockReset();
  removeMutate.mockReset();
  friendsQuery.refetch.mockReset();
  mutations.blocked = false;
  friendsQuery.isError = false;
  friendsQuery.error = null;
  friendsQuery.isFetching = false;
  friendsQuery.errorUpdateCount = 0;
  friendsQuery.data = [friend('1', 'Minh Anh'), friend('2', 'Jordan')];
});

function openMenu(index: number) {
  const trigger = screen.getAllByRole('button', { name: 'more' })[index];
  fireEvent.keyDown(trigger, { key: 'Enter' });
  return trigger;
}

function choose(index: number, item: 'block' | 'remove') {
  const trigger = openMenu(index);
  fireEvent.click(screen.getByRole('menuitem', { name: item }));
  return trigger;
}

it('lists friends as flat rows with one named menu each and no hairlines between them', () => {
  render(<CircleList />);
  const rows = screen.getAllByRole('listitem');
  expect(rows).toHaveLength(2);
  for (const row of rows) {
    expect(row).not.toHaveClass('border', 'rounded-xl');
  }
  for (const row of rows) {
    expect(row.className).not.toMatch(/before:|border-[bt]|divide-/);
  }
  expect(screen.queryByRole('button', { name: 'block' })).toBeNull();
  expect(screen.queryByRole('button', { name: 'remove' })).toBeNull();
  const menus = screen.getAllByRole('button', { name: 'more' });
  expect(menus).toHaveLength(2);
  for (const menu of menus) {
    expect(menu).toHaveClass('size-11');
  }
});

it('shows placeholder rows, not the empty state, while the list is pending', () => {
  friendsQuery.data = undefined;
  friendsQuery.isFetching = true;
  render(<CircleList />);
  expect(screen.getByRole('status')).toHaveAttribute('aria-busy', 'true');
  expect(screen.queryByText('emptyTitle')).toBeNull();
  expect(screen.queryByRole('listitem')).toBeNull();
});

it('shows the empty state only once an empty list has arrived', () => {
  friendsQuery.data = [];
  render(<CircleList />);
  expect(screen.getByText('emptyTitle')).toBeInTheDocument();
  expect(screen.queryByRole('status')).toBeNull();
});

it('shows a named retry when the list never arrived and keeps it up, busy, while retrying', () => {
  friendsQuery.data = undefined;
  friendsQuery.isError = true;
  friendsQuery.errorUpdateCount = 1;
  const { rerender } = render(<CircleList />);
  const retry = screen.getByRole('button', { name: 'friendsLoadError' });
  expect(retry).toHaveAttribute('aria-busy', 'false');
  fireEvent.click(retry);
  expect(friendsQuery.refetch).toHaveBeenCalledTimes(1);

  friendsQuery.isFetching = true;
  rerender(<CircleList />);
  expect(
    screen.getByRole('button', { name: 'friendsLoadError' })
  ).toHaveAttribute('aria-busy', 'true');
  expect(screen.queryByRole('status')).toBeNull();
  expect(screen.queryByText('emptyTitle')).toBeNull();
});

it('keeps a loaded list usable when a background refetch fails', () => {
  friendsQuery.isError = true;
  friendsQuery.error = new ApiError('INTERNAL', 500, true);
  render(<CircleList />);
  expect(screen.queryByRole('button', { name: 'friendsLoadError' })).toBeNull();
  expect(screen.getAllByRole('listitem')).toHaveLength(2);
});

it('drops the cached rows when access to the list is lost', () => {
  friendsQuery.isError = true;
  friendsQuery.error = new ApiError('FORBIDDEN', 403, false);
  render(<CircleList />);
  expect(screen.queryByRole('listitem')).toBeNull();
  expect(
    screen.getByRole('button', { name: 'friendsLoadError' })
  ).toBeInTheDocument();
});

it('asks before blocking, and cancelling does nothing and returns focus to the menu', async () => {
  render(<CircleList />);
  const trigger = choose(1, 'block');
  const dialog = screen.getByRole('alertdialog');
  expect(within(dialog).getByText('blockTitle')).toBeInTheDocument();
  expect(within(dialog).getByText('blockBody')).toBeInTheDocument();
  expect(within(dialog).getByRole('button', { name: 'block' })).toHaveClass(
    'bg-kallo-error-fill'
  );

  fireEvent.click(within(dialog).getByRole('button', { name: 'cancel' }));
  expect(screen.queryByRole('alertdialog')).toBeNull();
  expect(blockMutate).not.toHaveBeenCalled();
  await waitFor(() => expect(trigger).toHaveFocus());
});

it('blocks the right friend once, holds the dialog while it runs, then shuts the row', async () => {
  render(<CircleList />);
  const trigger = choose(1, 'block');
  const confirm = within(screen.getByRole('alertdialog')).getByRole('button', {
    name: 'block',
  });
  fireEvent.click(confirm);
  fireEvent.click(confirm);
  expect(blockMutate).toHaveBeenCalledTimes(1);
  expect(blockMutate).toHaveBeenCalledWith('u-2', expect.any(Object));
  expect(confirm).toBeDisabled();
  expect(screen.getByRole('button', { name: 'cancel' })).toBeDisabled();

  mutations.blocked = true;
  act(() => {
    blockMutate.mock.lastCall?.[1].onSuccess();
    blockMutate.mock.lastCall?.[1].onSettled();
  });
  expect(screen.queryByRole('alertdialog')).toBeNull();
  await waitFor(() => expect(trigger).toHaveFocus());
  expect(trigger).toHaveAttribute('aria-disabled', 'true');
  openMenu(1);
  expect(screen.queryByRole('menuitem')).toBeNull();
});

it('asks before removing with the remove copy, and keeps the dialog open to retry a failure', () => {
  render(<CircleList />);
  choose(0, 'remove');
  const dialog = screen.getByRole('alertdialog');
  expect(within(dialog).getByText('removeTitle')).toBeInTheDocument();
  expect(within(dialog).getByText('removeBody')).toBeInTheDocument();
  fireEvent.click(within(dialog).getByRole('button', { name: 'remove' }));
  expect(removeMutate).toHaveBeenCalledWith('u-1', expect.any(Object));

  act(() => {
    removeMutate.mock.lastCall?.[1].onError();
    removeMutate.mock.lastCall?.[1].onSettled();
  });
  const retry = within(screen.getByRole('alertdialog')).getByRole('button', {
    name: 'remove',
  });
  expect(retry).toBeEnabled();
  fireEvent.click(retry);
  expect(removeMutate).toHaveBeenCalledTimes(2);
});

it('closes only the confirm on Escape inside the invite modal', () => {
  render(
    <Dialog open>
      <DialogContent>
        <DialogTitle>invite</DialogTitle>
        <CircleList />
      </DialogContent>
    </Dialog>
  );
  choose(0, 'remove');
  const confirm = screen.getByRole('alertdialog');
  fireEvent.keyDown(confirm, { key: 'Escape' });
  expect(screen.queryByRole('alertdialog')).toBeNull();
  expect(screen.getByRole('dialog')).toBeInTheDocument();
  expect(removeMutate).not.toHaveBeenCalled();
  expect(screen.getAllByRole('listitem')).toHaveLength(2);
});

it('offers Add friend only on unconnected group members and confirms before sending', () => {
  const person = (userId: string) => ({
    ...friend(userId, userId).profile,
    userId,
    role: 'member',
  });
  const group = {
    id: 'lunch',
    kind: 'group' as const,
    myRole: 'member' as const,
    name: 'Lunch club',
    members: [
      person('me'),
      person('u-1'),
      person('Cedar'),
      { ...person('Birch'), blockedByMe: true },
      { ...person('Elm'), removedByMe: true },
    ],
  };
  const { rerender } = render(<GroupMembersList group={group} />);
  const add = () => screen.getByRole('button', { name: /requestAdd/ });
  fireEvent.click(add());
  expect(requestChange).not.toHaveBeenCalled();
  fireEvent.click(within(screen.getByRole('alertdialog')).getByText('cancel'));
  expect(requestChange).not.toHaveBeenCalled();
  fireEvent.click(add());
  fireEvent.click(screen.getByText('requestSend'));
  expect(requestChange).toHaveBeenCalledWith(
    { action: 'send', targetUserId: 'Cedar', groupId: 'lunch' },
    expect.anything()
  );
  rerender(<GroupMembersList group={{ ...group, kind: 'direct' }} />);
  expect(screen.queryByRole('button', { name: /requestAdd/ })).toBeNull();
});

it.each([
  ['incoming', 'requestRespond', 'requestAccept', 'accept'],
  ['incoming', 'requestRespond', 'requestDecline', 'decline'],
  ['outgoing', 'requestSent', 'requestUndo', 'cancel'],
] as const)(
  'shows %s requests with no accepted friends and scopes %s to its pending id',
  (direction, open, button, action) => {
    friendsQuery.data = [
      { ...friend('4', 'Cedar'), status: 'pending', direction },
    ];
    render(<CircleList />);
    expect(screen.queryByText('emptyTitle')).toBeNull();
    expect(screen.queryByText('more')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: new RegExp(open) }));
    expect(requestChange).not.toHaveBeenCalled();
    fireEvent.click(screen.getByText(button));
    expect(requestChange).toHaveBeenCalledWith(
      { action, friendshipId: 'f-4', targetUserId: 'u-4' },
      expect.anything()
    );
  }
);
