import { beforeEach, expect, it, vi } from 'vitest';
import { SHARED_OPEN_GRAPH } from '@/lib/seo/open-graph';
import en from '@/messages/en/groups.json';
import vi_ from '@/messages/vi/groups.json';

const { getLocale, preview, locale } = vi.hoisted(() => ({
  getLocale: vi.fn(),
  preview: vi.fn(),
  locale: vi.fn(),
}));
vi.mock('next/cache', () => ({ io: async () => {} }));
vi.mock('next-intl/server', async () => {
  const { createTranslator } =
    await vi.importActual<typeof import('next-intl')>('next-intl');
  return {
    getLocale,
    getTranslations: async (options: { locale: 'en' | 'vi' }) =>
      createTranslator({
        locale: options.locale,
        messages: { groups: options.locale === 'vi' ? vi_ : en },
        namespace: 'groups.invitation',
      }),
  };
});
vi.mock('@/lib/actions/invites/invitation', () => ({
  previewInvitation: preview,
}));
vi.mock('@/lib/actions/invites/resolve', () => ({ inviterLocale: locale }));
vi.mock('@/components/groups/links/invitation/invitation-page', () => ({
  InvitationPage: () => null,
}));

const { generateMetadata } = await import('../page');
const metadata = (code: string) =>
  generateMetadata({ params: Promise.resolve({ locale: 'en', code }) });

beforeEach(() => {
  vi.resetAllMocks();
  getLocale.mockResolvedValue('en');
});

it.each([
  ['en', 'Join Lunch club on Kallo', 'en_US'],
  ['vi', 'Tham gia nhóm Lunch club trên Kallo', 'vi_VN'],
])(
  'previews a group in the sender’s language (%s), whoever asks',
  async (language, title, tag) => {
    preview.mockResolvedValue({
      kind: 'group',
      status: 'open',
      from: 'Alex',
      name: 'Lunch club',
      groupId: null,
    });
    locale.mockResolvedValue(language);
    const meta = await metadata('7KQ2MXP9WB');
    const image = {
      url: '/api/og/invite/7kq2mxp9wb',
      width: 1200,
      height: 630,
    };
    expect(preview).toHaveBeenCalledWith('7kq2mxp9wb', null);
    expect(meta).toMatchObject({
      title: { absolute: title },
      robots: { index: false, follow: false },
      openGraph: {
        title,
        url: 'https://kallo.fit/i/7kq2mxp9wb',
        siteName: 'Kallo',
        images: [image],
        locale: tag,
      },
      twitter: { images: [image] },
    });
  }
);

it('names the person on a friend link', async () => {
  preview.mockResolvedValue({ kind: 'friend', status: 'open', from: 'Linh' });
  locale.mockResolvedValue('vi');
  expect((await metadata('7kq2mxp9wb')).title).toEqual({
    absolute: 'Kết bạn với Linh trên Kallo',
  });
});

it('says nothing about an expired, disabled or malformed link', async () => {
  preview.mockResolvedValue(null);
  const expired = await metadata('7kq2mxp9wb');
  expect(expired.title).toEqual({ absolute: 'Invitation on Kallo' });
  expect(expired.openGraph).toMatchObject({ images: SHARED_OPEN_GRAPH.images });
  expect(locale).not.toHaveBeenCalled();

  preview.mockClear();
  expect((await metadata('alex_sample')).title).toEqual({
    absolute: 'Invitation on Kallo',
  });
  expect(preview).not.toHaveBeenCalled();
});
