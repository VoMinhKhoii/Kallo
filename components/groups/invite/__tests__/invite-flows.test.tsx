// @vitest-environment jsdom
import {
  onlineManager,
  QueryClient,
  QueryClientProvider,
} from '@tanstack/react-query';
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, it, vi } from 'vitest';
import { CircleAddMenu } from '@/components/groups/circle-add-menu';
import { friendsKeys } from '@/lib/domain/social/query-keys';
import { CircleList } from '../circle-list';
import { CreateGroupForm } from '../create-group-form';
import { InviteLinkSection } from '../invite-link-section';

const { remove, block, create, postJson, fetchFriends } = vi.hoisted(() => ({
  remove: vi.fn(),
  block: vi.fn(),
  create: vi.fn(),
  postJson: vi.fn(),
  fetchFriends: vi.fn(),
}));
const friends = ['Mai', 'Linh', 'An'].map((name, i) => ({
  friendshipId: name,
  status: i === 2 ? 'pending' : 'accepted',
  profile: {
    userId: 'id-' + name,
    handle: name.toLowerCase(),
    displayName: name,
  },
}));
vi.mock('@/components/billing/premium-guard-provider', () => ({
  usePremiumGuard: () => ({ locked: () => false, requirePremium: () => true }),
}));
vi.mock('@/lib/api/client-fetch', () => ({ postJson }));
vi.mock('@/lib/domain/social/circle-client', async (importOriginal) => ({
  ...(await importOriginal<
    typeof import('@/lib/domain/social/circle-client')
  >()),
  fetchFriends,
  removeFriend: remove,
  blockFriend: block,
}));
vi.mock('@/hooks/social/circle/use-chat-groups', () => ({
  useCreateChatGroup: () => ({ mutate: create }),
}));
vi.mock('@/hooks/social/circle/use-invites', () => ({
  useFriendLink: () => ({
    data: { code: '7kq2mxp9wb', expiresAt: '2030-05-23T12:00:00.000Z' },
  }),
}));
vi.mock('@/hooks/profile/use-profile', () => ({
  useMyProfile: () => ({ data: { handle: 'minh' } }),
  useRenameProfile: () => ({}),
}));

function renderWithFriends(ui: React.ReactElement, roster = friends) {
  fetchFriends.mockResolvedValue(roster);
  const client = new QueryClient({
    defaultOptions: { queries: { staleTime: Infinity, retry: false } },
  });
  client.setQueryData(friendsKeys.all, roster);
  render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
  return client;
}

afterEach(() => {
  onlineManager.setOnline(true);
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

it.each([
  ['remove', remove],
  ['block', block],
] as const)('confirms %s for the intended friend', async (verb, mutate) => {
  const user = userEvent.setup();
  renderWithFriends(<CircleList />);
  mutate.mockRejectedValueOnce(new Error('Network unavailable'));
  const menuButton = screen.getAllByRole('button', { name: 'more' })[1];
  const openDialog = async () => {
    await user.click(menuButton);
    await user.click(await screen.findByRole('menuitem', { name: verb }));
    return screen.findByRole('alertdialog');
  };
  const first = await openDialog();
  await user.click(within(first).getByRole('button', { name: 'cancel' }));
  await waitFor(() => expect(menuButton).toHaveFocus());
  expect(mutate).not.toHaveBeenCalled();

  const dialog = await openDialog();
  const button = within(dialog).getByRole('button', { name: verb });
  fireEvent.click(button);
  fireEvent.click(button);
  expect(button).toBeDisabled();
  await waitFor(() => expect(button).toBeEnabled());
  expect(mutate).toHaveBeenCalledTimes(1);
  expect(mutate).toHaveBeenCalledWith('id-Linh');
  await user.click(button);
  await waitFor(() => expect(dialog).not.toBeInTheDocument());
  expect(mutate).toHaveBeenCalledTimes(2);
});

it.each(['done', 'blockName'])(
  'reports the selected profile, then offers %s',
  async (choice) => {
    const user = userEvent.setup();
    renderWithFriends(<CircleList />);
    const button = screen.getAllByRole('button', { name: 'more' })[1];
    const open = async () => {
      await user.click(button);
      await user.click(await screen.findByRole('menuitem', { name: 'report' }));
      return within(await screen.findByRole('alertdialog'));
    };
    const first = await open();
    expect(first.getAllByRole('radio')).toHaveLength(7);
    await user.click(first.getByRole('radio', { name: 'reasons.spam' }));
    await user.click(first.getByRole('button', { name: 'cancel' }));
    await waitFor(() => expect(button).toHaveFocus());
    expect(postJson).not.toHaveBeenCalled();

    const dialog = await open();
    const send = dialog.getByRole('button', { name: 'send' });
    expect(send).toBeDisabled();
    await user.click(dialog.getByRole('radio', { name: 'reasons.self_harm' }));
    postJson
      .mockRejectedValueOnce(new Error('Offline'))
      .mockResolvedValueOnce({ id: 'report-id' });
    fireEvent.click(send);
    fireEvent.click(send);
    await waitFor(() => expect(send).toBeEnabled());
    expect(postJson).toHaveBeenCalledTimes(1);
    expect(postJson).toHaveBeenCalledWith('/api/v1/reports', {
      targetKind: 'profile',
      targetId: 'id-Linh',
      reason: 'self_harm',
    });
    await user.click(send);
    const next = await screen.findByRole('button', { name: choice });
    expect(postJson).toHaveBeenCalledTimes(2);
    expect(block).not.toHaveBeenCalled();
    await user.click(next);
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
    if (choice === 'done') {
      expect(block).not.toHaveBeenCalled();
      await waitFor(() => expect(button).toHaveFocus());
    } else {
      expect(block).toHaveBeenCalledWith('id-Linh');
    }
    expect(remove).not.toHaveBeenCalled();
  }
);

it('shares the short link and does not copy on dismissal', async () => {
  const share = vi
    .fn()
    .mockRejectedValue(new DOMException('Dismissed', 'AbortError'));
  const writeText = vi.fn();
  vi.stubGlobal('navigator', { share, clipboard: { writeText } });
  render(<InviteLinkSection />);
  fireEvent.click(await screen.findByRole('button', { name: 'shareLink' }));
  expect(share).toHaveBeenCalledWith({
    text: 'shareText',
    url: window.location.origin + '/i/7kq2mxp9wb',
  });
  await Promise.resolve();
  expect(writeText).not.toHaveBeenCalled();
});

it('keeps only selected friends across searches and submits once', async () => {
  const user = userEvent.setup();
  renderWithFriends(<CreateGroupForm onCreated={vi.fn()} />);
  expect(screen.queryByRole('button', { name: 'An' })).toBeNull();
  const submit = screen.getByRole('button', { name: 'submit' });
  expect(submit).toBeDisabled();
  await user.type(screen.getByLabelText('nameLabel'), ' Dinner ');
  const search = screen.getByRole('textbox', { name: 'searchPlaceholder' });
  await user.click(screen.getByRole('button', { name: 'Mai' }));
  await user.type(search, 'lin');
  await user.click(screen.getByRole('button', { name: 'Linh' }));
  await user.clear(search);
  expect(
    screen.getByRole('button', { name: 'Mai', pressed: true })
  ).toBeVisible();
  await user.click(screen.getByRole('button', { name: 'Mai' }));
  await user.click(submit);
  expect(create).toHaveBeenCalledTimes(1);
  expect(create).toHaveBeenCalledWith(
    { name: 'Dinner', memberUserIds: ['id-Linh'] },
    expect.any(Object)
  );
});

it.each([
  ['addFriend', 'yourLink', 'nameLabel'],
  ['createGroup', 'nameLabel', 'yourLink'],
])('opens only the chosen %s flow', async (action, visible, absent) => {
  const user = userEvent.setup();
  renderWithFriends(<CircleAddMenu />);
  await user.click(screen.getByRole('button', { name: 'addFriend' }));
  await user.click(await screen.findByRole('menuitem', { name: action }));
  const dialog = within(await screen.findByRole('dialog'));
  expect(await dialog.findByLabelText(visible)).toBeVisible();
  expect(dialog.queryByRole('tablist')).toBeNull();
  expect(dialog.queryByLabelText(absent)).toBeNull();
});

it('offers a personal invitation when there are no friends to add', async () => {
  const user = userEvent.setup();
  renderWithFriends(<CircleAddMenu />, []);
  await user.click(screen.getByRole('button', { name: 'addFriend' }));
  await user.click(
    await screen.findByRole('menuitem', { name: 'createGroup' })
  );
  await user.click(await screen.findByRole('button', { name: 'addFriendCta' }));
  expect(await screen.findByLabelText('yourLink')).toBeVisible();
  expect(screen.queryByRole('button', { name: 'addFriendCta' })).toBeNull();
});

it('retries a stale empty list before asking the inviter to share another link', async () => {
  const user = userEvent.setup();
  const client = renderWithFriends(<CircleAddMenu />, []);
  const refresh = Promise.withResolvers<typeof friends>();
  fetchFriends.mockReturnValueOnce(refresh.promise).mockResolvedValue(friends);
  await client.invalidateQueries({ queryKey: friendsKeys.all });
  await user.click(screen.getByRole('button', { name: 'addFriend' }));
  await user.click(
    await screen.findByRole('menuitem', { name: 'createGroup' })
  );
  const dialog = within(await screen.findByRole('dialog'));
  expect(dialog.getByRole('status')).toHaveAttribute('aria-busy', 'true');
  expect(dialog.queryByText('emptyTitle')).toBeNull();
  refresh.reject(new TypeError('offline'));
  expect(await dialog.findByText('friendsLoadError')).toBeVisible();
  expect(dialog.queryByText('addFriendCta')).toBeNull();
  await user.click(dialog.getByRole('button', { name: 'retry' }));
  expect(await dialog.findByRole('button', { name: 'Mai' })).toBeVisible();
  expect(dialog.queryByText('friendsLoadError')).toBeNull();
  expect(create).not.toHaveBeenCalled();
});

it.each(['empty', 'missing'])(
  'recovers on reconnect when the cached roster is %s',
  async (cached) => {
    const user = userEvent.setup();
    const client = renderWithFriends(<CircleAddMenu />, []);
    if (cached === 'missing')
      client.removeQueries({ queryKey: friendsKeys.all });
    await client.invalidateQueries({ queryKey: friendsKeys.all });
    fetchFriends.mockResolvedValue(friends);
    act(() => onlineManager.setOnline(false));
    await user.click(screen.getByRole('button', { name: 'addFriend' }));
    await user.click(
      await screen.findByRole('menuitem', { name: 'createGroup' })
    );
    const dialog = within(await screen.findByRole('dialog'));
    expect(client.getQueryState(friendsKeys.all)?.fetchStatus).toBe('paused');
    expect(dialog.queryByText('emptyTitle')).toBeNull();
    expect(dialog.getByText('friendsLoadError')).toBeVisible();
    expect(dialog.getByRole('button', { name: 'retry' })).toBeEnabled();
    expect(fetchFriends).not.toHaveBeenCalled();
    act(() => onlineManager.setOnline(true));
    expect(await dialog.findByRole('button', { name: 'Mai' })).toBeVisible();
    expect(dialog.queryByText('friendsLoadError')).toBeNull();
    expect(create).not.toHaveBeenCalled();
  }
);
