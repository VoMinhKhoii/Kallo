// @vitest-environment jsdom
import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '@/lib/core/errors/client';

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
}));
const friends = vi.hoisted(() => ({
  list: [] as unknown[],
  isError: false,
  isFetching: false,
  error: null as unknown,
  refetch: vi.fn(),
}));
vi.mock('@/hooks/social/circle/use-friends', () => ({
  useFriends: () => ({
    data: friends.list,
    isPending: false,
    isError: friends.isError,
    isSuccess: !friends.isError,
    isFetching: friends.isFetching,
    error: friends.error,
    refetch: friends.refetch,
  }),
}));
vi.mock('@/hooks/profile/use-profile', () => ({
  useMyProfile: () => ({ data: undefined }),
}));
vi.mock('@/hooks/social/sharing/use-share-meal-with-friends', () => ({
  useShareMealWithFriends: () => ({ isPending: false, mutate: vi.fn() }),
}));
vi.mock('@/hooks/ui/use-mobile', () => ({ useIsMobile: () => false }));
vi.mock('@/components/shared/surface-state/surface-state', () => ({
  SurfaceState: ({ title }: { title: string }) => <p>{title}</p>,
}));

import { ShareMealDialog } from '@/components/groups/share-meal-dialog';

describe('ShareMealDialog', () => {
  beforeEach(() => {
    friends.isError = false;
    friends.isFetching = false;
    friends.error = null;
    friends.refetch.mockClear();
  });

  it('mounts closed without throwing', () => {
    // Regression: the even-split check ran `evenParts(seated.length + 1)` in a
    // render-time memo, and with nobody seated that is `evenParts(1)`, which
    // throws by contract. The dialog mounts with its trigger on EVERY meal
    // card, so this crashed the whole logging feed without anyone opening it.
    expect(() =>
      render(
        <ShareMealDialog
          mealId="meal-1"
          mealName="Bánh mì thịt nướng"
          totalKcal={1040}
          trigger={<button type="button">Share</button>}
        />
      )
    ).not.toThrow();

    expect(screen.getByRole('button', { name: 'Share' })).toBeInTheDocument();
  });

  function openWithFriend(copyOnly: boolean) {
    friends.list = [
      {
        status: 'accepted',
        profile: { userId: 'u1', handle: 'noah', displayName: 'Noah' },
      },
    ];
    render(
      <ShareMealDialog
        copyOnly={copyOnly}
        mealId="meal-1"
        mealName="Bánh mì thịt nướng"
        totalKcal={1040}
        trigger={<button type="button">Share</button>}
      />
    );
    fireEvent.click(screen.getByRole('button', { name: 'Share' }));
    fireEvent.click(screen.getByRole('button', { name: /Noah/ }));
  }

  it('opens on the split tab', () => {
    openWithFriend(false);
    expect(screen.getByRole('tab', { name: 'mode.split' })).toHaveAttribute(
      'aria-selected',
      'true'
    );
    expect(screen.getAllByRole('slider')).toHaveLength(1);
  });

  it('opens a cheat meal whole, with no tabs', () => {
    openWithFriend(true);
    expect(screen.queryAllByRole('tab')).toHaveLength(0);
    expect(screen.queryAllByRole('slider')).toHaveLength(0);
  });

  const noah = {
    status: 'accepted',
    profile: { userId: 'u1', handle: 'noah', displayName: 'Noah' },
  };
  const minh = {
    status: 'accepted',
    profile: { userId: 'u2', handle: 'minh', displayName: 'Minh Anh' },
  };

  const dialog = () => (
    <ShareMealDialog
      mealId="meal-1"
      mealName="Bánh mì thịt nướng"
      totalKcal={1040}
      trigger={<button type="button">Share</button>}
    />
  );

  function openWithTwo() {
    friends.list = [noah, minh];
    const view = render(dialog());
    fireEvent.click(screen.getByRole('button', { name: 'Share' }));
    fireEvent.click(screen.getByRole('button', { name: /Noah/ }));
    fireEvent.click(screen.getByRole('button', { name: /Minh Anh/ }));
    return { view };
  }

  const shareButton = () => screen.getByRole('button', { name: /^submit/ });

  it('keeps the draft and retries in place when a friend check fails', () => {
    const { view } = openWithTwo();
    expect(shareButton()).toBeEnabled();
    const sliders = screen.getAllByRole('slider').length;

    friends.isError = true;
    view.rerender(dialog());

    expect(screen.getAllByRole('slider')).toHaveLength(sliders);
    expect(screen.getByText('friendsCheckError')).toBeInTheDocument();
    expect(screen.queryByText('errorTitle')).not.toBeInTheDocument();
    expect(shareButton()).toBeDisabled();

    fireEvent.click(screen.getByRole('button', { name: 'retry' }));
    expect(friends.refetch).toHaveBeenCalledTimes(1);

    friends.isFetching = true;
    view.rerender(dialog());
    const retry = screen.getByRole('button', { name: 'retry' });
    expect(retry).toHaveAttribute('aria-busy', 'true');
    fireEvent.click(retry);
    expect(friends.refetch).toHaveBeenCalledTimes(1);
  });

  it('shows the illustrated error when no one is picked yet', () => {
    friends.list = [noah];
    friends.isError = true;
    render(
      <ShareMealDialog
        mealId="meal-1"
        mealName="Bánh mì thịt nướng"
        totalKcal={1040}
        trigger={<button type="button">Share</button>}
      />
    );
    fireEvent.click(screen.getByRole('button', { name: 'Share' }));

    expect(screen.getByText('errorTitle')).toBeInTheDocument();
    expect(screen.queryByText('friendsCheckError')).not.toBeInTheDocument();
  });

  it('clears the picked friends when access is lost even if the next read succeeds', () => {
    const { view } = openWithTwo();
    friends.isError = true;
    friends.error = new ApiError('UNAUTHORIZED', 401, false);
    view.rerender(dialog());

    expect(screen.queryAllByRole('slider')).toHaveLength(0);
    expect(screen.queryByLabelText('Bỏ Noah')).not.toBeInTheDocument();
    expect(screen.getByText('errorTitle')).toBeInTheDocument();
    expect(shareButton()).toBeDisabled();
    friends.isError = false;
    friends.error = null;
    view.rerender(dialog());
    expect(screen.queryByLabelText('Bỏ Noah')).not.toBeInTheDocument();
    expect(shareButton()).toBeDisabled();
  });

  it('pauses Share while the list refreshes', () => {
    const { view } = openWithTwo();
    friends.isFetching = true;
    view.rerender(dialog());

    expect(shareButton()).toBeDisabled();
  });

  it.each([
    ['one friend left', [noah]],
    ['an empty circle', []],
  ])('names a friend who left until they are removed (%s)', (_, list) => {
    const { view } = openWithTwo();
    friends.list = list;
    view.rerender(dialog());

    expect(screen.getByRole('alert')).toHaveTextContent('missingFriend');
    expect(shareButton()).toBeDisabled();
    expect(screen.getByLabelText('Bỏ Noah')).toBeInTheDocument();

    fireEvent.click(screen.getByLabelText('Bỏ Minh Anh'));

    if (list.length > 0) {
      expect(screen.queryByRole('alert')).not.toBeInTheDocument();
      expect(screen.getByLabelText('Bỏ Noah')).toBeInTheDocument();
      expect(shareButton()).toBeEnabled();
      return;
    }
    expect(screen.getByRole('alert')).toHaveTextContent('missingFriend');
    fireEvent.click(screen.getByLabelText('Bỏ Noah'));
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(screen.getByText('emptyTitle')).toBeInTheDocument();
    expect(shareButton()).toBeDisabled();
  });
});
