// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { ChatGroupDetail } from '@/lib/actions/chat-groups/types';

vi.mock('@/hooks/social/circle/use-chat-groups', () => ({
  useRenameGroup: () => ({ isPending: false, mutate: vi.fn() }),
}));
vi.mock('@/components/groups/info/group-members-list', () => ({
  GroupMembersList: () => <div>member-list</div>,
}));
vi.mock('@/components/groups/info/group-add-people', () => ({
  GroupAddPeople: () => <div>add-people-form</div>,
}));
vi.mock('@/components/groups/info/group-leave-button', () => ({
  GroupLeaveButton: () => <button type="button">leave-group</button>,
}));

vi.mock('@/hooks/ui/use-mobile', () => ({ useIsMobile: () => false }));
vi.mock('next-intl', () => ({
  useTranslations: () => (key: string, args?: { count: number }) =>
    args ? key + ' ' + args.count : key,
}));
import { GroupInfo } from '../group-info';
import { GroupInfoPanel } from '../group-info-panel';

const GROUP: ChatGroupDetail = {
  id: 'group-1',
  kind: 'group',
  name: 'Dinner club',
  myRole: 'member',
  members: [],
};

describe('GroupInfoPanel', () => {
  it('keeps members open and starts add people collapsed', async () => {
    const user = userEvent.setup();
    render(<GroupInfoPanel group={GROUP} />);

    const members = screen.getByRole('button', { name: 'membersHeading' });
    const addPeople = screen.getByRole('button', { name: 'addPeople' });

    expect(members).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByText('member-list')).toBeInTheDocument();
    expect(addPeople).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByText('add-people-form')).not.toBeInTheDocument();

    await user.click(addPeople);

    expect(addPeople).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByText('add-people-form')).toBeInTheDocument();
  });
});

it('opens the member picker directly for a regular group member', async () => {
  const user = userEvent.setup();
  const { rerender } = render(<GroupInfo group={GROUP} />);
  expect(screen.queryByText('add-people-form')).toBeNull();
  await user.click(screen.getByRole('button', { name: 'addPeople' }));
  expect(screen.getByText('add-people-form')).toBeInTheDocument();
  expect(screen.queryByText('member-list')).toBeNull();
  rerender(<GroupInfo group={{ ...GROUP, id: 'next' }} />);
  expect(screen.queryByText('add-people-form')).toBeNull();
  await user.click(screen.getByRole('button', { name: 'membersLabel 0' }));
  expect(screen.getByText('member-list')).toBeInTheDocument();
  expect(screen.queryByText('add-people-form')).toBeNull();
});

it('does not offer member actions on a direct conversation or a missing group', () => {
  const { rerender } = render(<GroupInfo group={undefined} />);
  expect(screen.queryByRole('button')).toBeNull();
  rerender(<GroupInfo group={{ ...GROUP, kind: 'direct' }} />);
  expect(screen.queryByRole('button')).toBeNull();
});
