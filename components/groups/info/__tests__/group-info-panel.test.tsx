// @vitest-environment jsdom
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ChatGroupDetail } from '@/lib/actions/chat-groups/types';

const { mutate, push } = vi.hoisted(() => ({ mutate: vi.fn(), push: vi.fn() }));
vi.mock('@/i18n/navigation', () => ({ useRouter: () => ({ push }) }));
vi.mock('@/hooks/social/circle/use-chat-groups', () => ({
  useLeaveChatGroup: () => ({ mutate, isPending: false }),
  useRenameGroup: () => ({ isPending: false, mutate: vi.fn() }),
}));
vi.mock('@/components/groups/info/group-members-list', () => ({
  GroupMembersList: () => <div>member-list</div>,
}));
vi.mock('@/components/groups/info/group-add-people', () => ({
  GroupAddPeople: () => <div>add-people-form</div>,
}));

import { GroupInfoPanel } from '../group-info-panel';

const GROUP: ChatGroupDetail = {
  id: 'group-1',
  kind: 'group',
  name: 'Dinner club',
  myRole: 'member',
  members: [],
};

const member = (userId: string, role: string) => ({
  userId,
  role,
  handle: userId,
  displayName: 'Pine',
  avatarUrl: null,
  avatarSeed: null,
  hasCustomAvatar: false,
});
const group: ChatGroupDetail = {
  id: 'lunch',
  kind: 'group',
  myRole: 'owner',
  name: 'Lunch',
  members: [
    member('me', 'owner'),
    member('pine', 'member'),
    member('birch', 'member'),
  ],
};
describe('leave a named group', () => {
  beforeEach(() => vi.clearAllMocks());
  it('requires an explicit current member and clears the choice on cancel or removal', async () => {
    const user = userEvent.setup();
    const view = render(<GroupInfoPanel group={group} />);
    const open = () =>
      user.click(screen.getByRole('button', { name: 'transferLeave' }));
    await open();
    const confirm = () =>
      within(screen.getByRole('alertdialog')).getByRole('button', {
        name: 'transferLeave',
      });
    expect(confirm()).toBeDisabled();
    expect(screen.queryByRole('option', { name: /@me/ })).toBeNull();
    expect(screen.getByRole('option', { name: /@pine/ })).toBeInTheDocument();
    await user.selectOptions(screen.getByRole('combobox'), 'pine');
    await user.keyboard('{Escape}');
    expect(mutate).not.toHaveBeenCalled();
    await open();
    expect(confirm()).toBeDisabled();
    await user.selectOptions(screen.getByRole('combobox'), 'pine');
    view.rerender(
      <GroupInfoPanel
        group={{
          ...group,
          members: group.members.filter((m) => m.userId !== 'pine'),
        }}
      />
    );
    expect(confirm()).toBeDisabled();
    await user.selectOptions(screen.getByRole('combobox'), 'birch');
    await user.click(confirm());
    expect(mutate).toHaveBeenCalledWith(
      { groupId: 'lunch', newOwnerUserId: 'birch' },
      expect.anything()
    );
    expect(push).not.toHaveBeenCalled();
    mutate.mock.calls[0][1].onSuccess();
    expect(push).toHaveBeenCalledWith('/circle');
  });
  it('does not turn an open transfer confirmation into a regular leave when the last candidate leaves', async () => {
    const user = userEvent.setup();
    const view = render(<GroupInfoPanel group={group} />);
    await user.click(screen.getByRole('button', { name: 'transferLeave' }));
    view.rerender(
      <GroupInfoPanel
        group={{ ...group, members: group.members.slice(0, 1) }}
      />
    );
    expect(screen.queryByRole('alertdialog')).toBeNull();
    expect(screen.getByRole('button', { name: 'leave' })).toBeInTheDocument();
    expect(mutate).not.toHaveBeenCalled();
  });
  it('keeps the ordinary action for a member', async () => {
    const user = userEvent.setup();
    render(<GroupInfoPanel group={{ ...group, myRole: 'member' }} />);
    await user.click(screen.getByRole('button', { name: 'leave' }));
    expect(screen.queryByRole('combobox')).toBeNull();
    await user.click(screen.getByRole('button', { name: 'leaveConfirm' }));
    expect(mutate).toHaveBeenCalledWith(
      { groupId: 'lunch' },
      expect.anything()
    );
  });
});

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
