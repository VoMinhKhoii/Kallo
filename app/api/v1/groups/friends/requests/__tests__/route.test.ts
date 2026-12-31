import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Errors } from '@/lib/core/errors/catalog';
import { POST } from '../route';
const { actor, read, send, limit } = vi.hoisted(() => ({
  actor: vi.fn(),
  read: vi.fn(),
  send: vi.fn(),
  limit: vi.fn(),
}));
vi.mock('@/lib/api/auth', () => ({ requireUserId: actor, readJsonBody: read }));
vi.mock('@/lib/actions/groups/friend-requests', () => ({
  respondToFriendRequest: send,
}));
vi.mock('@/lib/infra/rate-limit/limiter/limiter', () => ({
  assertRateLimit: limit,
}));
const targetUserId = 'b1ffcd88-8d1a-4ef8-bb6d-6bb9bd380a22';
const id = 'c2aade77-7e2b-4ef8-bb6d-6bb9bd380a33';
const request = () => POST({} as never);
describe('groupmate friend requests', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    actor.mockResolvedValue('viewer');
    send.mockResolvedValue({ status: 'pending' });
  });
  it('charges the signed-in actor before parsing and canonicalizes ids', async () => {
    read.mockResolvedValue({
      action: 'send',
      groupId: id.toUpperCase(),
      targetUserId: targetUserId.toUpperCase(),
    });
    const result = await request();
    expect(await result.json()).toEqual({ status: 'pending' });
    expect(limit).toHaveBeenCalledWith('friendRequest', {
      kind: 'user',
      value: 'viewer',
    });
    expect(actor.mock.invocationCallOrder[0]).toBeLessThan(
      limit.mock.invocationCallOrder[0]
    );
    expect(limit.mock.invocationCallOrder[0]).toBeLessThan(
      read.mock.invocationCallOrder[0]
    );
    expect(send).toHaveBeenCalledWith('viewer', {
      action: 'send',
      groupId: id,
      targetUserId,
    });
  });
  it.each(['accept', 'decline', 'cancel'])(
    'scopes %s to the selected request',
    async (action) => {
      const input = { action, friendshipId: id, targetUserId };
      read.mockResolvedValue(input);
      await request();
      expect(send).toHaveBeenCalledWith('viewer', input);
    }
  );
  it.each([
    { action: 'send', targetUserId },
    { action: 'approve', targetUserId, friendshipId: id },
    { action: 'accept', groupId: id, targetUserId },
    { action: 'decline', friendshipId: 'bad', targetUserId },
    { action: 'cancel', targetUserId, friendshipId: id, actorId: 'other' },
  ])('rejects incomplete and spoofed actions', async (input) => {
    read.mockResolvedValue(input);
    expect((await request()).status).toBe(400);
    expect(send).not.toHaveBeenCalled();
  });
  it('returns a refusal from the action', async () => {
    read.mockResolvedValue({
      action: 'accept',
      friendshipId: id,
      targetUserId,
    });
    send.mockRejectedValue(Errors.notFound('Gone'));
    expect((await request()).status).toBe(404);
  });
});
