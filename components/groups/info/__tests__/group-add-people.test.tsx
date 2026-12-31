// @vitest-environment jsdom
import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { toast } from 'sonner';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ChatGroupDetail } from '@/lib/actions/chat-groups/types';
import type { CircleMember } from '@/lib/actions/groups/types';
import { ApiError } from '@/lib/core/errors/client';
import { GroupAddPeople } from '../group-add-people';

const friendsState: {
  current: {
    data: CircleMember[] | undefined;
    error: unknown;
    isError: boolean;
    isFetching: boolean;
    errorUpdateCount: number;
    refetch: () => void;
  };
} = {
  current: {
    data: undefined,
    error: null,
    isError: false,
    isFetching: true,
    errorUpdateCount: 0,
    refetch: vi.fn(),
  },
};
const mutateMock = vi.fn();
const requirePremium = vi.fn(() => false);

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string, params?: Record<string, unknown>) =>
    params?.name ? `${key}(${String(params.name)})` : key,
}));
vi.mock('@/hooks/social/circle/use-friends', () => ({
  useFriends: () => friendsState.current,
}));
vi.mock('@/hooks/social/circle/use-chat-groups', () => ({
  useAddGroupMembers: () => ({ mutate: mutateMock, isPending: false }),
}));
vi.mock('@/components/billing/premium-guard-provider', () => ({
  usePremiumGuard: () => ({ locked: () => true, requirePremium }),
}));
vi.mock('@/components/billing/premium-chip', () => ({
  PremiumChip: () => <span>Premium</span>,
}));
vi.mock('@/components/shared/profile-avatar', () => ({
  ProfileAvatar: () => null,
}));
vi.mock('@/components/shared/surface-state/surface-illustration', () => ({
  SurfaceIllustration: () => null,
}));
vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn() } }));

function friend(userId: string, displayName: string): CircleMember {
  return {
    friendshipId: `f-${userId}`,
    status: 'accepted',
    direction: null,
    profile: {
      userId,
      handle: userId,
      displayName,
      avatarSeed: null,
      avatarUrl: null,
      hasCustomAvatar: false,
    },
  };
}

const GROUP: ChatGroupDetail = {
  id: 'group-1',
  kind: 'group',
  name: 'Lunch club',
  myRole: 'owner',
  members: [],
};

function loaded(data: CircleMember[]) {
  friendsState.current = {
    data,
    error: null,
    isError: false,
    isFetching: false,
    errorUpdateCount: 0,
    refetch: vi.fn(),
  };
}

describe('GroupAddPeople', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    loaded([friend('u-minh', 'Minh Anh'), friend('u-sarah', 'Sarah K.')]);
  });

  it('submits once as a free non-owner and never asks for an upgrade', async () => {
    render(<GroupAddPeople group={{ ...GROUP, myRole: 'member' }} />);
    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: 'Minh Anh' }));
    expect(screen.queryByText('Premium')).toBeNull();
    await user.click(screen.getByRole('button', { name: /addCta/ }));
    expect(requirePremium).not.toHaveBeenCalled();
    expect(mutateMock).toHaveBeenCalledOnce();
    expect(mutateMock.mock.calls[0][0]).toEqual(['u-minh']);
  });

  it('shows placeholder rows while friends load', () => {
    friendsState.current = {
      ...friendsState.current,
      data: undefined,
      isFetching: true,
    };
    render(<GroupAddPeople group={GROUP} />);

    expect(screen.getByRole('status')).toBeInTheDocument();
    expect(screen.queryByText('everyoneIn')).not.toBeInTheDocument();
  });

  it('says the friends list failed instead of claiming everyone is in', () => {
    friendsState.current = {
      data: undefined,
      error: new TypeError('fetch failed'),
      isError: true,
      isFetching: false,
      errorUpdateCount: 1,
      refetch: vi.fn(),
    };
    render(<GroupAddPeople group={GROUP} />);

    expect(screen.getByText('friendsLoadError')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'retry' })).toBeEnabled();
    expect(screen.queryByText('everyoneIn')).not.toBeInTheDocument();
  });

  it('says everyone is in only after a successful read', () => {
    loaded([]);
    render(<GroupAddPeople group={GROUP} />);
    expect(screen.getByText('everyoneIn')).toBeInTheDocument();
  });

  it('keeps a friend at their limit selected, inline, without a paywall', async () => {
    render(<GroupAddPeople group={GROUP} />);
    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: 'Sarah K.' }));
    await user.click(screen.getByRole('button', { name: /addCta/ }));
    expect(requirePremium).not.toHaveBeenCalled();

    const [, callbacks] = mutateMock.mock.calls[0];
    act(() =>
      callbacks.onError(
        new ApiError(
          'CIRCLE_LIMIT_REACHED',
          409,
          false,
          'Sarah K. đã đạt giới hạn 2 nhóm của gói miễn phí.',
          undefined,
          undefined,
          undefined,
          'u-sarah'
        )
      )
    );

    expect(screen.getByRole('alert')).toHaveTextContent(
      'memberNamed(Sarah K.)'
    );
    expect(screen.getByRole('button', { name: /addCta/ })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Sarah K.' })).toHaveAttribute(
      'aria-pressed',
      'true'
    );
    expect(requirePremium).not.toHaveBeenCalled();
    expect(toast.error).not.toHaveBeenCalled();

    await user.click(screen.getByRole('button', { name: 'Minh Anh' }));
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /addCta/ })).toBeEnabled();
  });

  it('keeps Add available after a transport failure', async () => {
    render(<GroupAddPeople group={GROUP} />);
    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: 'Minh Anh' }));
    await user.click(screen.getByRole('button', { name: /addCta/ }));
    const [, callbacks] = mutateMock.mock.calls[0];
    act(() => callbacks.onError(new TypeError('fetch failed')));

    expect(screen.getByRole('alert')).toHaveTextContent('addError');
    expect(screen.getByRole('button', { name: /addCta/ })).toBeEnabled();
  });

  it('keeps the picks and holds Add when refreshing a loaded list fails', async () => {
    const { rerender } = render(<GroupAddPeople group={GROUP} />);
    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: 'Minh Anh' }));

    const refetch = vi.fn();
    friendsState.current = {
      ...friendsState.current,
      error: new TypeError('fetch failed'),
      isError: true,
      errorUpdateCount: 1,
      refetch,
    };
    rerender(<GroupAddPeople group={GROUP} />);

    expect(screen.getByText('friendsLoadError')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /addCta/ })).toBeDisabled();
    await user.click(screen.getByRole('button', { name: 'retry' }));
    expect(refetch).toHaveBeenCalledOnce();

    friendsState.current = { ...friendsState.current, isFetching: true };
    rerender(<GroupAddPeople group={GROUP} />);
    const retry = screen.getByRole('button', { name: 'retry' });
    expect(retry).toHaveAttribute('aria-busy', 'true');
    await user.click(retry);
    expect(refetch).toHaveBeenCalledOnce();
    expect(screen.getByRole('button', { name: 'Minh Anh' })).toHaveAttribute(
      'aria-pressed',
      'true'
    );
  });
});
