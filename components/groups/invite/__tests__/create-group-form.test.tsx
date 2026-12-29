// @vitest-environment jsdom
import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { toast } from 'sonner';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { CircleMember } from '@/lib/actions/groups/types';
import { ApiError } from '@/lib/core/errors/client';
import { CreateGroupForm } from '../create-group-form';

interface FriendsState {
  data: CircleMember[] | undefined;
  error: unknown;
  isError: boolean;
  isFetching: boolean;
  errorUpdateCount: number;
  refetch: () => void;
}

const friendsState: { current: FriendsState } = {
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

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string, params?: Record<string, unknown>) =>
    params?.name ? `${key}(${String(params.name)})` : key,
}));
vi.mock('@/hooks/social/circle/use-friends', () => ({
  useFriends: () => friendsState.current,
}));
vi.mock('@/hooks/social/circle/use-chat-groups', () => ({
  useCreateChatGroup: () => ({ mutate: mutateMock, isPending: false }),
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

const MINH = friend('u-minh', 'Minh Anh');
const SARAH = friend('u-sarah', 'Sarah K.');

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

function limitError(memberId?: string) {
  return new ApiError(
    'CIRCLE_LIMIT_REACHED',
    409,
    false,
    'Sarah K. đã đạt giới hạn 2 nhóm của gói miễn phí.',
    undefined,
    undefined,
    undefined,
    memberId
  );
}

async function pickAndSubmit(names: string[]) {
  const user = userEvent.setup();
  await user.type(screen.getByLabelText('nameLabel'), 'Sunday runners');
  for (const name of names) {
    await user.click(screen.getByRole('button', { name }));
  }
  await user.click(screen.getByRole('button', { name: 'submit' }));
  return user;
}

function failLastSubmit(error: unknown) {
  const [, callbacks] = mutateMock.mock.calls.at(-1) ?? [];
  act(() => callbacks.onError(error));
}

describe('CreateGroupForm', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    loaded([MINH, SARAH]);
  });

  it('lists friends as flat rows with no hairlines between them', () => {
    render(<CreateGroupForm onCreated={vi.fn()} />);
    for (const name of ['Minh Anh', 'Sarah K.']) {
      const button = screen.getByRole('button', { name });
      const row = button.closest('li');
      expect(row?.className ?? '').not.toMatch(/before:|border-[bt]|divide-/);
      expect(button.className).not.toMatch(/border-[bt]/);
    }
  });

  it('shows placeholder rows while friends load, never the empty state', () => {
    friendsState.current = { ...friendsState.current, data: undefined };
    friendsState.current.isFetching = true;
    render(<CreateGroupForm onCreated={vi.fn()} />);

    expect(screen.getByRole('status')).toHaveAttribute('aria-busy', 'true');
    expect(screen.queryByText('emptyTitle')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'submit' })).toBeDisabled();
  });

  it('names the missing friends list in the roster and keeps the name', async () => {
    const refetch = vi.fn();
    friendsState.current = {
      data: undefined,
      error: new TypeError('fetch failed'),
      isError: true,
      isFetching: false,
      errorUpdateCount: 1,
      refetch,
    };
    render(<CreateGroupForm onCreated={vi.fn()} />);
    const user = userEvent.setup();
    await user.type(screen.getByLabelText('nameLabel'), 'Sunday runners');

    expect(screen.getByText('friendsLoadError')).toBeInTheDocument();
    expect(screen.queryByText('emptyTitle')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'retry' }));
    expect(refetch).toHaveBeenCalledOnce();
    expect(screen.getByLabelText('nameLabel')).toHaveValue('Sunday runners');
  });

  it('marks Try again busy while the retry runs', () => {
    friendsState.current = {
      data: undefined,
      error: new TypeError('fetch failed'),
      isError: true,
      isFetching: true,
      errorUpdateCount: 1,
      refetch: vi.fn(),
    };
    render(<CreateGroupForm onCreated={vi.fn()} />);

    const retry = screen.getByRole('button', { name: 'retry' });
    expect(retry).toBeDisabled();
    expect(retry).toHaveAttribute('aria-busy', 'true');
  });

  it('shows the empty state only after a successful read', () => {
    loaded([]);
    render(<CreateGroupForm onCreated={vi.fn()} />);
    expect(screen.getByText('emptyTitle')).toBeInTheDocument();
  });

  it('names the friend at their limit and waits for a selection change', async () => {
    const { rerender } = render(<CreateGroupForm onCreated={vi.fn()} />);
    const user = await pickAndSubmit(['Minh Anh', 'Sarah K.']);
    expect(mutateMock).toHaveBeenCalledWith(
      { name: 'Sunday runners', memberUserIds: ['u-minh', 'u-sarah'] },
      expect.any(Object)
    );

    failLastSubmit(limitError('u-sarah'));
    rerender(<CreateGroupForm onCreated={vi.fn()} />);

    expect(screen.getByRole('alert')).toHaveTextContent(
      'memberNamed(Sarah K.)'
    );
    expect(screen.getByRole('button', { name: 'submit' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Sarah K.' })).toHaveAttribute(
      'aria-pressed',
      'true'
    );
    expect(toast.error).not.toHaveBeenCalled();

    await user.click(screen.getByRole('button', { name: 'Sarah K.' }));

    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'submit' })).toBeEnabled();
  });

  it('brings the error and Create group into view together', async () => {
    const scrollIntoView = vi.fn();
    Element.prototype.scrollIntoView = scrollIntoView;
    render(<CreateGroupForm onCreated={vi.fn()} />);
    await pickAndSubmit(['Minh Anh', 'Sarah K.']);
    expect(scrollIntoView).not.toHaveBeenCalled();
    failLastSubmit(limitError('u-sarah'));

    expect(scrollIntoView).toHaveBeenCalledWith({ block: 'nearest' });
    const cluster = scrollIntoView.mock.contexts[0] as HTMLElement;
    expect(cluster).toContainElement(screen.getByRole('alert'));
    expect(cluster).toContainElement(
      screen.getByRole('button', { name: 'submit' })
    );
  });

  it('falls back to the generic line without a matching member id', async () => {
    render(<CreateGroupForm onCreated={vi.fn()} />);
    await pickAndSubmit(['Minh Anh', 'Sarah K.']);
    failLastSubmit(limitError());

    expect(screen.getByRole('alert')).toHaveTextContent('memberGeneric');
    expect(screen.getByRole('alert')).not.toHaveTextContent('Sarah');
    expect(screen.getByRole('button', { name: 'submit' })).toBeDisabled();
  });

  it('keeps retry open after a transport failure', async () => {
    render(<CreateGroupForm onCreated={vi.fn()} />);
    const user = await pickAndSubmit(['Minh Anh']);
    failLastSubmit(new TypeError('fetch failed'));

    expect(screen.getByRole('alert')).toHaveTextContent('createError');
    const submit = screen.getByRole('button', { name: 'submit' });
    expect(submit).toBeEnabled();
    await user.click(submit);
    expect(mutateMock).toHaveBeenCalledTimes(2);
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('holds submit and offers a retry when a refresh fails over a cached list', async () => {
    const refetch = vi.fn();
    friendsState.current = {
      data: [MINH, SARAH],
      error: new TypeError('fetch failed'),
      isError: true,
      isFetching: false,
      errorUpdateCount: 1,
      refetch,
    };
    render(<CreateGroupForm onCreated={vi.fn()} />);
    const user = userEvent.setup();
    await user.type(screen.getByLabelText('nameLabel'), 'Sunday runners');
    await user.click(screen.getByRole('button', { name: 'Minh Anh' }));

    expect(screen.getByText('friendsLoadError')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'submit' })).toBeDisabled();
    await user.click(screen.getByRole('button', { name: 'retry' }));
    expect(refetch).toHaveBeenCalledOnce();
    expect(screen.getByRole('button', { name: 'Minh Anh' })).toHaveAttribute(
      'aria-pressed',
      'true'
    );
  });

  it('holds submit while the roster refetches', async () => {
    friendsState.current = { ...friendsState.current, isFetching: true };
    render(<CreateGroupForm onCreated={vi.fn()} />);
    const user = userEvent.setup();
    await user.type(screen.getByLabelText('nameLabel'), 'Sunday runners');
    await user.click(screen.getByRole('button', { name: 'Minh Anh' }));

    expect(screen.getByRole('button', { name: 'submit' })).toBeDisabled();
  });

  it('drops a pick that is no longer an eligible friend before submitting', async () => {
    const { rerender } = render(<CreateGroupForm onCreated={vi.fn()} />);
    const user = userEvent.setup();
    await user.type(screen.getByLabelText('nameLabel'), 'Sunday runners');
    await user.click(screen.getByRole('button', { name: 'Minh Anh' }));
    await user.click(screen.getByRole('button', { name: 'Sarah K.' }));

    loaded([MINH]);
    rerender(<CreateGroupForm onCreated={vi.fn()} />);
    await user.click(screen.getByRole('button', { name: 'submit' }));

    expect(mutateMock).toHaveBeenCalledWith(
      { name: 'Sunday runners', memberUserIds: ['u-minh'] },
      expect.any(Object)
    );
  });
});
