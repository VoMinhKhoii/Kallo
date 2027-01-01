import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  GET as getInvitation,
  POST as respond,
} from '@/app/api/v1/groups/join/[code]/route';
import { Errors } from '@/lib/core/errors/catalog';
import { GET as getQueue, POST as manage } from '../route';
const { actor, read, limit, preview, owner, answer, decide } = vi.hoisted(
  () => ({
    actor: vi.fn(),
    read: vi.fn(),
    limit: vi.fn(),
    preview: vi.fn(),
    owner: vi.fn(),
    answer: vi.fn(),
    decide: vi.fn(),
  })
);
vi.mock('@/lib/api/auth', () => ({ requireUserId: actor, readJsonBody: read }));
vi.mock('@/lib/actions/chat-groups/links/links', () => ({
  previewGroupLink: preview,
  readGroupLink: owner,
  respondToGroupLink: answer,
  manageGroupLink: decide,
}));
vi.mock('@/lib/infra/rate-limit/limiter/limiter', () => ({
  assertRateLimit: limit,
}));
const id = 'b1ffcd88-8d1a-4ef8-bb6d-6bb9bd380a22';
const requestId = 'c2aade77-7e2b-4ef8-bb6d-6bb9bd380a33';
const context = (target = id) => ({
  params: Promise.resolve({
    groupId: target.toUpperCase(),
    code: target.toUpperCase(),
  }),
});
const request = {} as never;

describe('group link routes', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    actor.mockResolvedValue('viewer');
    preview.mockResolvedValue({ name: 'Lunch', status: 'available' });
    owner.mockResolvedValue({ link: null, requests: [] });
    answer.mockResolvedValue({ name: 'Lunch', status: 'pending', requestId });
    decide.mockResolvedValue({ link: null, requests: [] });
  });
  it.each([getInvitation, getQueue, respond, manage])(
    'checks identity before reaching the invitation',
    async (route) => {
      actor.mockRejectedValueOnce(Errors.notAuthenticated());
      const result = await route(request, context());
      expect(result.status).toBe(401);
      for (const action of [limit, read, preview, owner, answer, decide])
        expect(action).not.toHaveBeenCalled();
    }
  );
  it('reads only after sign-in and keeps the queue and preview out of shared caches', async () => {
    const guest = await getInvitation(request, context());
    const admin = await getQueue(request, context());
    expect(await guest.json()).toEqual({ name: 'Lunch', status: 'available' });
    expect(await admin.json()).toEqual({ link: null, requests: [] });
    expect(preview).toHaveBeenCalledWith('viewer', id);
    expect(owner).toHaveBeenCalledWith('viewer', id);
    for (const r of [guest, admin])
      expect(r.headers.get('cache-control')).toBe('private, no-store');
    expect(answer).not.toHaveBeenCalled();
    expect(decide).not.toHaveBeenCalled();
  });
  it.each([
    [respond, 'groupLinkRequest', answer, { action: 'request' }],
    [respond, 'groupLinkRequest', answer, { action: 'withdraw', requestId }],
    [manage, 'groupLinkManage', decide, { action: 'approve', requestId }],
    [manage, 'groupLinkManage', decide, { action: 'decline', requestId }],
    [manage, 'groupLinkManage', decide, { action: 'create' }],
    [manage, 'groupLinkManage', decide, { action: 'revoke', code: id }],
  ] as const)(
    'charges the actor before reading a valid request',
    async (route, policy, change, input) => {
      read.mockResolvedValue(input);
      const result = await route(request, context());
      expect(result.status).toBe(200);
      expect(limit).toHaveBeenCalledWith(policy, {
        kind: 'user',
        value: 'viewer',
      });
      expect(actor.mock.invocationCallOrder[0]).toBeLessThan(
        limit.mock.invocationCallOrder[0]
      );
      expect(limit.mock.invocationCallOrder[0]).toBeLessThan(
        read.mock.invocationCallOrder[0]
      );
      expect(change).toHaveBeenCalledWith('viewer', id, input);
    }
  );
  it.each([
    [manage, { action: 'approve' }],
    [manage, { action: 'request' }],
    [manage, { action: 'revoke', code: 'bad' }],
    [respond, { action: 'approve', requestId }],
    [respond, { action: 'withdraw' }],
    [respond, { action: 'request', userId: id }],
  ] as const)(
    'rejects missing, malformed or mismatched decisions',
    async (route, input) => {
      read.mockResolvedValue(input);
      expect((await route(request, context())).status).toBe(400);
      expect(decide).not.toHaveBeenCalled();
      expect(answer).not.toHaveBeenCalled();
    }
  );
  it('rejects invalid paths and does not disclose unavailable invitations', async () => {
    expect((await getInvitation(request, context('bad'))).status).toBe(400);
    expect(preview).not.toHaveBeenCalled();
    preview.mockRejectedValueOnce(Errors.notFound('Expired'));
    expect((await getInvitation(request, context())).status).toBe(404);
  });
});
