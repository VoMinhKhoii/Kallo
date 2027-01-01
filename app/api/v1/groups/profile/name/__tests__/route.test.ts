import { beforeEach, expect, it, vi } from 'vitest';

const renameMyProfile = vi.fn();
const readJsonBody = vi.fn();
vi.mock('@/lib/actions/groups/profile', () => ({ renameMyProfile }));
vi.mock('@/lib/api/auth', () => ({
  requireUserId: async () => 'viewer',
  readJsonBody,
}));
const { POST } = await import('@/app/api/v1/groups/profile/name/route');

beforeEach(() => {
  renameMyProfile.mockReset();
  readJsonBody.mockReset();
});

it.each([{}, null, { displayName: '  ' }, { displayName: 'a'.repeat(51) }])(
  'responds with a validation error for %j',
  async (body) => {
    readJsonBody.mockResolvedValue(body);
    const response = await POST({} as never);
    expect(response.status).toBe(400);
    expect(await response.json()).toMatchObject({
      error: { code: 'VALIDATION_FAILED' },
    });
    expect(renameMyProfile).not.toHaveBeenCalled();
  }
);

it('clears only the current user’s name on explicit null', async () => {
  readJsonBody.mockResolvedValue({
    displayName: null,
    handle: 'discard',
    userId: 'another',
  });
  const profile = { displayName: null, handle: 'keep' };
  renameMyProfile.mockResolvedValue(profile);
  const response = await POST({} as never);
  expect(response.status).toBe(200);
  expect(renameMyProfile).toHaveBeenCalledExactlyOnceWith('viewer', null);
  expect(await response.json()).toEqual({ profile });
});
