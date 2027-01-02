import { expect, it, vi } from 'vitest';
import { DELETE } from '../route';

const remove = vi.hoisted(() => vi.fn());
vi.mock('@/lib/api/auth', () => ({ requireUserId: async () => 'viewer' }));
vi.mock('@/lib/actions/chat-groups/disband', () => ({
  disbandChatGroup: remove,
}));
it('deletes only the group in the path for the authenticated user', async () => {
  const groupId = 'b1ffcd88-8d1a-4ef8-bb6d-6bb9bd380a22';
  remove.mockResolvedValue({ deleted: true });
  const res = await DELETE({} as never, {
    params: Promise.resolve({ groupId }),
  });
  expect(res.status).toBe(200);
  expect(await res.json()).toEqual({ deleted: true });
  expect(remove).toHaveBeenCalledWith('viewer', groupId);
});
