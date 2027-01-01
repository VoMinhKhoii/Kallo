import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DELETE, POST } from '../route';

const { body, transfer, leave } = vi.hoisted(() => ({
  body: vi.fn(),
  transfer: vi.fn(),
  leave: vi.fn(),
}));
vi.mock('@/lib/api/auth', () => ({
  readJsonBody: body,
  requireUserId: async () => 'viewer',
}));
vi.mock('@/lib/actions/chat-groups/transfer', () => ({
  transferAndLeave: transfer,
}));
vi.mock('@/lib/actions/chat-groups/membership', () => ({
  leaveChatGroup: leave,
}));

const groupId = 'c2aade77-7e2b-4ef8-bb6d-6bb9bd380a33';
const newOwnerUserId = 'b1ffcd88-8d1a-4ef8-bb6d-6bb9bd380a22';
const ctx = { params: Promise.resolve({ groupId }) };
describe('leaving with and without a successor', () => {
  beforeEach(() => vi.clearAllMocks());
  it('takes the owner from the session and group from the path', async () => {
    body.mockResolvedValue({
      groupId: 'other',
      actorId: 'other',
      newOwnerUserId: newOwnerUserId.toUpperCase(),
    });
    transfer.mockResolvedValue({ left: true });
    const response = await POST({} as never, ctx);
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ left: true });
    expect(transfer).toHaveBeenCalledWith('viewer', {
      groupId,
      newOwnerUserId,
    });
    expect(leave).not.toHaveBeenCalled();
  });
  it.each([{}, { newOwnerUserId: 'not-an-id' }])(
    'refuses a missing or invalid member',
    async (input) => {
      body.mockResolvedValue(input);
      expect((await POST({} as never, ctx)).status).toBe(400);
      expect(transfer).not.toHaveBeenCalled();
      expect(leave).not.toHaveBeenCalled();
    }
  );
  it('keeps ordinary DELETE unchanged', async () => {
    leave.mockResolvedValue({ left: true });
    expect((await DELETE({} as never, ctx)).status).toBe(200);
    expect(leave).toHaveBeenCalledWith('viewer', groupId);
    expect(transfer).not.toHaveBeenCalled();
    expect(body).not.toHaveBeenCalled();
  });
});
