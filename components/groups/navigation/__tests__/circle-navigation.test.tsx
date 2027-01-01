// @vitest-environment jsdom
import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CircleFeedLink } from '@/components/groups/navigation/circle-feed-link';
import { CircleFeedPanel } from '@/components/groups/navigation/circle-feed-panel';
import { ViewSwitcher } from '@/components/groups/navigation/view-switcher';
import { ApiError } from '@/lib/core/errors/client';

const state = vi.hoisted(() => ({
  pathname: '/circle',
  detail: vi.fn(),
  refetch: vi.fn(),
}));
vi.mock('@/hooks/social/circle/use-chat-groups', () => ({
  useMyChatGroups: () => ({
    data: [
      { id, title: 'Lunch club', kind: 'group' },
      { id: 'direct', title: 'Private conversation', kind: 'direct' },
    ],
  }),
  useChatGroup: state.detail,
}));
vi.mock('@/hooks/social/circle/use-friend-thread-feed', () => ({
  useFriendsFeedReadMarker: () => ({ data: undefined }),
}));
vi.mock('@/components/groups/info/group-info-panel', () => ({
  GroupInfoPanel: ({ group }: { group: { name: string } }) => (
    <p>Members of {group.name}</p>
  ),
}));
vi.mock('next/navigation', () => ({
  notFound: () => {
    throw new Error('NEXT_NOT_FOUND');
  },
}));
vi.mock('@/i18n/navigation', () => ({
  usePathname: () => state.pathname,
  Link: ({
    href,
    prefetch: _prefetch,
    ...props
  }: {
    href: string;
    prefetch?: boolean;
  }) => <a href={`/en${href}`} {...props} />,
}));
vi.mock('@/components/groups/friends-feed', () => ({
  FriendsFeed: () => <div>All posts</div>,
}));
vi.mock('@/components/groups/group-feed', () => ({
  GroupFeed: ({ groupId }: { groupId: string }) => <div>Group {groupId}</div>,
}));
const id = 'fbbdd9c7-dbf3-418e-8b86-98feaa8d78a3';

describe('Circle local navigation', () => {
  beforeEach(() => {
    state.pathname = '/circle';
    window.history.replaceState(null, '', '/en/circle');
    vi.restoreAllMocks();
  });

  it('switches locale-aware history without a router navigation', () => {
    const push = vi.spyOn(window.history, 'pushState');
    render(<CircleFeedLink href={`/circle/g/${id}`}>Group</CircleFeedLink>);
    fireEvent.click(screen.getByRole('link'));
    expect(push).toHaveBeenCalledOnce();
    expect(window.location.pathname).toBe(`/en/circle/g/${id}`);
  });

  it.each([
    { ctrlKey: true },
    { metaKey: true },
    { shiftKey: true },
    { altKey: true },
    { button: 1 },
  ])('preserves native modified clicks %j', (modifier) => {
    const push = vi.spyOn(window.history, 'pushState');
    render(<CircleFeedLink href={`/circle/g/${id}`}>Group</CircleFeedLink>);
    fireEvent.click(screen.getByRole('link'), modifier);
    expect(push).not.toHaveBeenCalled();
  });

  it('uses ordinary routing from a share thread', () => {
    state.pathname = `/circle/${id}`;
    const push = vi.spyOn(window.history, 'pushState');
    render(<CircleFeedLink href="/circle">All</CircleFeedLink>);
    fireEvent.click(screen.getByRole('link'));
    expect(push).not.toHaveBeenCalled();
  });

  it('selects deep links and history changes without mounting inactive feeds', () => {
    const view = render(<CircleFeedPanel />);
    expect(screen.getByText('All posts')).toBeInTheDocument();
    state.pathname = `/circle/g/${id}`;
    view.rerender(<CircleFeedPanel />);
    expect(screen.getByText(`Group ${id}`)).toBeInTheDocument();
    expect(screen.queryByText('All posts')).not.toBeInTheDocument();
    state.pathname = `/circle/${id}`;
    view.rerender(<CircleFeedPanel />);
    expect(screen.queryByText(`Group ${id}`)).not.toBeInTheDocument();
    state.pathname = '/circle/g/not-a-uuid';
    expect(() => view.rerender(<CircleFeedPanel />)).toThrow('NEXT_NOT_FOUND');
  });
});

describe('the group name', () => {
  const group = { id, name: 'Lunch club', kind: 'group' };
  const name = () => screen.getByRole('link', { name: group.name });
  const pointer = {
    isPrimary: true,
    pointerType: 'touch',
    button: 0,
    clientX: 40,
    clientY: 20,
  };
  beforeEach(() => {
    vi.restoreAllMocks();
    state.pathname = '/circle';
    window.history.replaceState(null, '', '/en/circle');
    state.detail.mockReset().mockReturnValue({ data: group });
    state.refetch.mockReset();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('selects the feed first, then opens settings by click or keyboard', () => {
    const view = render(<ViewSwitcher />);
    expect(screen.queryByText('Private conversation')).toBeNull();
    expect(screen.queryByRole('button')).toBeNull();
    fireEvent.click(name());
    expect(state.detail).not.toHaveBeenCalled();
    expect(window.location.pathname).toBe(`/en/circle/g/${id}`);
    state.pathname = `/circle/g/${id}`;
    view.rerender(<ViewSwitcher />);
    const trigger = name();
    expect(trigger).toHaveAttribute('aria-haspopup', 'dialog');
    fireEvent.click(trigger, { detail: 1 });
    expect(state.detail).toHaveBeenCalledWith(id);
    expect(screen.getByText('Members of Lunch club')).toBeVisible();
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });
    expect(screen.queryByRole('dialog')).toBeNull();
    fireEvent.click(trigger, { detail: 0 });
    expect(screen.getByRole('dialog')).toBeVisible();
    state.pathname = '/circle';
    view.rerender(<ViewSwitcher />);
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('holds an inactive name without opening its feed on release', () => {
    vi.useFakeTimers();
    render(<ViewSwitcher />);
    const link = name();
    fireEvent.pointerDown(link, pointer);
    act(() => vi.advanceTimersByTime(490));
    expect(state.detail).not.toHaveBeenCalled();
    act(() => vi.advanceTimersByTime(20));
    expect(screen.getByText('Members of Lunch club')).toBeVisible();
    fireEvent.pointerUp(link, pointer);
    fireEvent.click(link, { detail: 1 });
    expect(window.location.pathname).toBe('/en/circle');
  });

  it('leaves swipes and cancelled holds alone', () => {
    vi.useFakeTimers();
    render(<ViewSwitcher />);
    const link = name();
    fireEvent.pointerDown(link, pointer);
    fireEvent.pointerMove(link, { ...pointer, clientX: 62 });
    fireEvent.pointerUp(link, pointer);
    fireEvent.click(link, { detail: 1 });
    expect(window.location.pathname).toBe('/en/circle');
    fireEvent.pointerDown(link, pointer);
    fireEvent.pointerCancel(link);
    act(() => vi.advanceTimersByTime(720));
    expect(state.detail).not.toHaveBeenCalled();
    fireEvent.pointerDown(link, pointer);
    fireEvent.pointerUp(link, pointer);
    fireEvent.click(link, { detail: 1 });
    expect(window.location.pathname).toBe(`/en/circle/g/${id}`);
  });

  it('respects a modified click on the selected name', () => {
    state.pathname = `/circle/g/${id}`;
    render(<ViewSwitcher />);
    const link = name();
    const event = new MouseEvent('click', {
      bubbles: true,
      cancelable: true,
      metaKey: true,
    });
    const native = vi.fn((e: Event) => {
      expect(e.defaultPrevented).toBe(false);
      e.preventDefault();
    });
    window.addEventListener('click', native, { once: true });
    fireEvent(link, event);
    expect(native).toHaveBeenCalledOnce();
    expect(state.detail).not.toHaveBeenCalled();
  });

  it('offers a retry in place and hides a cached roster after access is lost', () => {
    state.pathname = `/circle/g/${id}`;
    state.detail.mockReturnValue({ isError: true, refetch: state.refetch });
    const view = render(<ViewSwitcher />);
    fireEvent.click(name());
    fireEvent.click(screen.getByRole('button', { name: 'retry' }));
    expect(state.refetch).toHaveBeenCalledWith({ cancelRefetch: false });
    state.detail.mockReturnValue({ data: group });
    view.rerender(<ViewSwitcher />);
    expect(screen.getByText('Members of Lunch club')).toBeVisible();
    state.detail.mockReturnValue({
      data: group,
      error: new ApiError('FORBIDDEN', 403, false),
    });
    view.rerender(<ViewSwitcher />);
    expect(screen.queryByText('Members of Lunch club')).toBeNull();
    expect(screen.getByText('page.groupGone')).toBeVisible();
  });
});
