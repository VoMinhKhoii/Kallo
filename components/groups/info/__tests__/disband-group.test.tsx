// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { ChatGroupDetail } from '@/lib/actions/chat-groups/types';
import {
  chatGroupsKeys,
  shareThreadKeys,
} from '@/lib/domain/social/query-keys';

vi.mock('@/components/groups/info/group-members-list', () => ({
  GroupMembersList: () => <div>member-list</div>,
}));
const { remove, replace } = vi.hoisted(() => ({
  remove: vi.fn(),
  replace: vi.fn(),
}));
vi.mock('@/lib/domain/social/chat/client', () => ({ disbandGroup: remove }));
vi.mock('@/i18n/navigation', () => ({
  useRouter: () => ({ replace }),
  usePathname: () => '/circle/g/group-1',
}));
vi.mock('@/components/groups/info/group-add-people', () => ({
  GroupAddPeople: () => <div>add-people-form</div>,
}));
vi.mock('@/components/groups/info/group-leave-button', () => ({
  GroupLeaveButton: () => <button type="button">leave-group</button>,
}));

import { GroupInfoPanel } from '../group-info-panel';

const GROUP: ChatGroupDetail = {
  id: 'group-1',
  kind: 'group',
  name: 'Dinner club',
  myRole: 'member',
  members: [],
};

describe('GroupInfoPanel', () => {
  it('only offers permanent deletion to the owner of a named group', () => {
    const button = () => screen.queryByRole('button', { name: 'disband' });
    const client = new QueryClient();
    const panel = (group: ChatGroupDetail) => (
      <QueryClientProvider client={client}>
        <GroupInfoPanel group={group} />
      </QueryClientProvider>
    );
    const view = render(panel(GROUP));
    expect(button()).toBeNull();
    view.rerender(panel({ ...GROUP, myRole: 'owner' }));
    expect(button()).toBeVisible();
    view.rerender(panel({ ...GROUP, myRole: 'owner', kind: 'direct' }));
    expect(button()).toBeNull();
  });

  it('keeps the group on cancel and forgets the group and previously opened posts after deletion', async () => {
    const user = userEvent.setup();
    const client = new QueryClient();
    const detail = chatGroupsKeys.detail(GROUP.id);
    const feed = chatGroupsKeys.feed(GROUP.id);
    const list = chatGroupsKeys.list(0);
    const post = shareThreadKeys.detail('post');
    const other = { id: 'keep' };
    client.setQueryData(detail, GROUP);
    client.setQueryData(feed, { pages: [] });
    client.setQueryData(list, [GROUP, other]);
    client.setQueryData(post, { entry: { shareId: 'post' } });
    remove.mockResolvedValue({ deleted: true });
    render(
      <QueryClientProvider client={client}>
        <GroupInfoPanel group={{ ...GROUP, myRole: 'owner' }} />
      </QueryClientProvider>
    );
    const click = async (name: string) =>
      user.click(await screen.findByRole('button', { name }));
    await click('disband');
    await click('cancel');
    expect(remove).not.toHaveBeenCalled();
    expect(client.getQueryData(detail)).toEqual(GROUP);
    await click('disband');
    await click('disbandConfirm');
    await waitFor(() => expect(replace).toHaveBeenCalledWith('/circle'));
    expect(remove.mock.calls).toEqual([[GROUP.id]]);
    expect(client.getQueryData(list)).toEqual([other]);
    expect(client.getQueryData(detail)).toBeUndefined();
    expect(client.getQueryData(feed)).toBeUndefined();
    expect(client.getQueryData(post)).toBeUndefined();
  });

  it('reads the group again when the deletion is refused', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const user = userEvent.setup();
    const client = new QueryClient();
    const detail = chatGroupsKeys.detail(GROUP.id);
    const list = chatGroupsKeys.list(0);
    client.setQueryData(detail, GROUP);
    client.setQueryData(list, [GROUP]);
    remove.mockRejectedValue(new Error('gone'));
    render(
      <QueryClientProvider client={client}>
        <GroupInfoPanel group={{ ...GROUP, myRole: 'owner' }} />
      </QueryClientProvider>
    );
    await user.click(screen.getByRole('button', { name: 'disband' }));
    await user.click(
      await screen.findByRole('button', { name: 'disbandConfirm' })
    );
    await waitFor(() =>
      expect(client.getQueryState(detail)?.isInvalidated).toBe(true)
    );
    expect(client.getQueryState(list)?.isInvalidated).toBe(true);
  });
});
