import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  GET as readGroup,
  POST as manageGroup,
} from '@/app/api/v1/chat-groups/[groupId]/link/route';
import { POST as accept } from '@/app/api/v1/invites/[ref]/accept/route';
import { GET as preview } from '@/app/api/v1/invites/[ref]/route';
import { GET as friendLink } from '@/app/api/v1/invites/route';
import { Errors } from '@/lib/core/errors/catalog';

const mocks = vi.hoisted(() => ({
  actor: vi.fn(),
  viewer: vi.fn(),
  body: vi.fn(),
  limit: vi.fn(),
  ip: vi.fn(),
  previewInvitation: vi.fn(),
  acceptInvitation: vi.fn(),
  readFriendLink: vi.fn(),
  readGroupLink: vi.fn(),
  manageGroupLink: vi.fn(),
}));
vi.mock('@/lib/api/auth', () => ({
  requireUserId: mocks.actor,
  readJsonBody: mocks.body,
}));
vi.mock('@/lib/infra/auth/session', () => ({ getRequestUser: mocks.viewer }));
vi.mock('@/lib/infra/security/request-ip', () => ({ getRequestIp: mocks.ip }));
vi.mock('@/lib/infra/rate-limit/limiter/limiter', () => ({
  assertRateLimit: mocks.limit,
}));
vi.mock('@/lib/actions/invites/invitation', () => ({
  previewInvitation: mocks.previewInvitation,
  acceptInvitation: mocks.acceptInvitation,
  invitationUnavailable: () => Errors.notFound('gone'),
}));
vi.mock('@/lib/actions/invites/links', () => ({
  readFriendLink: mocks.readFriendLink,
  readGroupLink: mocks.readGroupLink,
  manageGroupLink: mocks.manageGroupLink,
}));

const code = '7kq2mxp9wb';
const groupId = 'b1ffcd88-8d1a-4ef8-bb6d-6bb9bd380a22';
const request = {} as never;
const context = {
  params: Promise.resolve({ ref: code, groupId }),
};
const open = { kind: 'friend', status: 'open', from: 'Alex' };

beforeEach(() => {
  vi.resetAllMocks();
  mocks.actor.mockResolvedValue('actor');
  mocks.viewer.mockResolvedValue(null);
  mocks.ip.mockReturnValue('203.0.113.9');
  mocks.previewInvitation.mockResolvedValue(open);
  mocks.acceptInvitation.mockResolvedValue({ ...open, status: 'joined' });
  mocks.readFriendLink.mockResolvedValue({ code });
  mocks.readGroupLink.mockResolvedValue({ link: null });
  mocks.manageGroupLink.mockResolvedValue({ link: null });
});

describe('opening an invitation', () => {
  it('works signed out, limited by address and kept out of shared caches', async () => {
    const response = await preview(request, context);
    expect(await response.json()).toEqual(open);
    expect(response.headers.get('cache-control')).toBe('private, no-store');
    expect(mocks.previewInvitation).toHaveBeenCalledWith(code, null);
    expect(mocks.limit).toHaveBeenCalledWith('inviteLookupIp', {
      kind: 'ip',
      value: '203.0.113.9',
    });

    mocks.viewer.mockResolvedValue({ id: 'viewer' });
    await preview(request, context);
    expect(mocks.previewInvitation).toHaveBeenLastCalledWith(code, 'viewer');
  });

  it('answers 404 when the link leads nowhere', async () => {
    mocks.previewInvitation.mockResolvedValue(null);
    expect((await preview(request, context)).status).toBe(404);
  });
});

describe('everything else needs an account', () => {
  it.each([accept, friendLink, readGroup, manageGroup])(
    'refuses a signed-out caller first',
    async (route) => {
      mocks.actor.mockRejectedValue(Errors.notAuthenticated());
      expect((await route(request, context)).status).toBe(401);
      for (const action of [
        mocks.limit,
        mocks.body,
        mocks.acceptInvitation,
        mocks.readFriendLink,
        mocks.readGroupLink,
        mocks.manageGroupLink,
      ])
        expect(action).not.toHaveBeenCalled();
    }
  );

  it('charges the person before accepting', async () => {
    const response = await accept(request, context);
    expect(await response.json()).toMatchObject({ status: 'joined' });
    expect(mocks.limit).toHaveBeenCalledWith('inviteAccept', {
      kind: 'user',
      value: 'actor',
    });
    expect(mocks.acceptInvitation).toHaveBeenCalledWith('actor', code);

    mocks.limit.mockRejectedValue(Errors.rateLimited());
    mocks.acceptInvitation.mockClear();
    expect((await accept(request, context)).status).toBe(429);
    expect(mocks.acceptInvitation).not.toHaveBeenCalled();
  });
});

describe('managing a group link', () => {
  it.each([{ action: 'create' }, { action: 'disable', code }])(
    'passes on $action',
    async (input) => {
      mocks.body.mockResolvedValue(input);
      expect((await manageGroup(request, context)).status).toBe(200);
      expect(mocks.manageGroupLink).toHaveBeenCalledWith(
        'actor',
        groupId,
        input
      );
    }
  );

  it.each([
    { action: 'disable' },
    { action: 'disable', code: '0Il1o00000' },
    { action: 'approve', requestId: groupId },
  ])('rejects %o', async (input) => {
    mocks.body.mockResolvedValue(input);
    expect((await manageGroup(request, context)).status).toBe(400);
    expect(mocks.manageGroupLink).not.toHaveBeenCalled();
  });
});
