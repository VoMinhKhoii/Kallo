import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, it, vi } from 'vitest';
import { friendsKeys } from '@/lib/domain/social/query-keys';
import { CircleList } from '../circle-list';
import { CreateGroupForm } from '../create-group-form';
import { InviteLinkSection } from '../invite-link-section';

const { remove, block, create } = vi.hoisted(() => ({
  remove: vi.fn(),
  block: vi.fn(),
  create: vi.fn(),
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
vi.mock('@/lib/domain/social/circle-client', () => ({
  fetchFriends: async () => friends,
  removeFriend: remove,
  blockFriend: block,
}));
vi.mock('@/hooks/social/circle/use-chat-groups', () => ({
  useCreateChatGroup: () => ({ mutate: create }),
}));
vi.mock('@/hooks/profile/use-profile', () => ({
  useMyProfile: () => ({ data: { handle: 'minh' } }),
  useSaveProfile: () => ({}),
}));

function renderWithFriends(ui: React.ReactElement) {
  const client = new QueryClient();
  client.setQueryData(friendsKeys.all, friends);
  return render(
    <QueryClientProvider client={client}>{ui}</QueryClientProvider>
  );
}

afterEach(() => {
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

it('shares the localized link and does not copy on dismissal', async () => {
  const share = vi
    .fn()
    .mockRejectedValue(new DOMException('Dismissed', 'AbortError'));
  const writeText = vi.fn();
  vi.stubGlobal('navigator', { share, clipboard: { writeText } });
  render(<InviteLinkSection />);
  fireEvent.click(await screen.findByRole('button', { name: 'shareLink' }));
  expect(share).toHaveBeenCalledWith({
    url: window.location.origin + '/en/invite/minh',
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
