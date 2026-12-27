// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, expect, it, vi } from 'vitest';
import { ViewSwitcher } from '@/components/groups/navigation/view-switcher';

const mocks = vi.hoisted(() => ({ read: vi.fn() }));
vi.mock('@/lib/domain/social/chat/client', async (original) => ({
  ...(await original<object>()),
  fetchMyChatGroups: mocks.read,
}));
vi.mock('@/hooks/social/circle/use-friend-thread-feed', () => ({
  useFriendsFeedReadMarker: () => ({ data: undefined }),
}));
vi.mock('@/i18n/navigation', () => ({ usePathname: () => '/circle' }));
vi.mock('@/components/groups/navigation/circle-feed-link', () => ({
  CircleFeedLink: (props: React.ComponentProps<'a'>) => <a {...props} />,
}));

const GROUPS = [
  { id: 'g1', kind: 'group', title: 'Lunch club', unread: false },
];
let client: QueryClient;

function renderSwitcher() {
  render(
    <QueryClientProvider client={client}>
      <ViewSwitcher />
    </QueryClientProvider>
  );
}

beforeEach(() => {
  mocks.read.mockReset();
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
});

it('keeps All beside the failure while groups are fetched again', async () => {
  const user = userEvent.setup();
  const answer = Promise.withResolvers<typeof GROUPS>();
  mocks.read
    .mockRejectedValueOnce(new Error('offline'))
    .mockReturnValueOnce(answer.promise);
  renderSwitcher();
  expect(await screen.findByText('loadError')).toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'retry' }));

  const retry = screen.getByRole('button', { name: 'retry' });
  await waitFor(() => expect(retry).toHaveAttribute('aria-busy', 'true'));
  await user.click(retry);
  expect(mocks.read).toHaveBeenCalledTimes(2);
  expect(screen.getByRole('link', { name: 'all' })).toBeInTheDocument();

  await act(async () => answer.resolve(GROUPS));
  expect(
    await screen.findByRole('link', { name: 'Lunch club' })
  ).toBeInTheDocument();
  expect(screen.queryByText('loadError')).not.toBeInTheDocument();
});

it('keeps loaded groups when a refresh fails', async () => {
  mocks.read
    .mockResolvedValueOnce(GROUPS)
    .mockRejectedValueOnce(new Error('offline'));
  renderSwitcher();
  await screen.findByRole('link', { name: 'Lunch club' });
  await act(() => client.invalidateQueries());

  expect(await screen.findByText('loadError')).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Lunch club' })).toBeInTheDocument();
});
