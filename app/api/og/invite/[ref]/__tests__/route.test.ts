import { beforeEach, expect, it, vi } from 'vitest';

const { preview, locale, limit } = vi.hoisted(() => ({
  preview: vi.fn(),
  locale: vi.fn(),
  limit: vi.fn(),
}));
vi.mock('@/lib/actions/invites/invitation', () => ({
  previewInvitation: preview,
}));
vi.mock('@/lib/actions/invites/resolve', () => ({ inviterLocale: locale }));
vi.mock('@/lib/infra/rate-limit/limiter/limiter', () => ({
  assertRateLimit: limit,
}));
vi.mock('next-intl/server', () => ({
  getTranslations: async () => (key: string) => key,
}));

const { GET } = await import('../route');
const image = () =>
  GET(
    new Request('https://kallo.fit/api/og/invite/7kq2mxp9wb', {
      headers: { 'x-forwarded-for': '203.0.113.9' },
    }) as never,
    { params: Promise.resolve({ ref: '7kq2mxp9wb' }) }
  );

beforeEach(() => {
  vi.resetAllMocks();
  locale.mockResolvedValue('vi');
});

it('draws the card for a stranger and never lets a cache keep it', async () => {
  preview.mockResolvedValue({ kind: 'friend', status: 'open', from: 'Linh' });
  const response = await image();
  expect(response.status).toBe(200);
  expect(response.headers.get('content-type')).toBe('image/png');
  expect(response.headers.get('cache-control')).toBe('no-store');
  expect(preview).toHaveBeenCalledWith('7kq2mxp9wb', null);
  expect(limit).toHaveBeenCalledWith('inviteLookupIp', {
    kind: 'ip',
    value: '203.0.113.9',
  });
});

it('falls back to the site image once the link is not active', async () => {
  preview.mockResolvedValue(null);
  const response = await image();
  expect(response.status).toBe(307);
  expect(response.headers.get('location')).toBe(
    'https://kallo.fit/og-image.png'
  );
});
