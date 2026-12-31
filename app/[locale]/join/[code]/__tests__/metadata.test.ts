import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it, vi } from 'vitest';
import { THEME_STORAGE_KEY } from '@/lib/core/theme/themes';
import { SHARED_OPEN_GRAPH } from '@/lib/seo/open-graph';
import en from '@/messages/en/groups.json';
import viMessages from '@/messages/vi/groups.json';

const { getLocale, getRequestUser } = vi.hoisted(() => ({
  getLocale: vi.fn(),
  getRequestUser: vi.fn(),
}));
vi.mock('next-intl/server', () => ({
  getLocale,
  getTranslations: async (namespace: string) => {
    expect(namespace).toBe('groups.groupLink');
    const messages = (await getLocale()) === 'vi' ? viMessages : en;
    return (key: keyof typeof en.groupLink) => messages.groupLink[key];
  },
}));
vi.mock('@/components/groups/invite/invite-auth-cta', () => ({}));
vi.mock('@/components/groups/links/group-invitation', () => ({}));
vi.mock('@/lib/infra/auth/session', () => ({ getRequestUser }));

const { default: GroupInvitePage, generateMetadata } = await import('../page');

it('applies the visitor’s appearance before the invitation loads', () => {
  const shell = GroupInvitePage({ params: new Promise<never>(() => {}) });
  expect(renderToStaticMarkup(shell)).toContain(THEME_STORAGE_KEY);
});

it.each([
  ['en', 'en_US', /group/i],
  ['vi', 'vi_VN', /nhóm/i],
] as const)(
  'labels the %s link as a group invitation without looking up the group or viewer',
  async (locale, tag, label) => {
    getLocale.mockResolvedValue(locale);
    const meta = await generateMetadata();
    expect(meta.robots).toEqual({ index: false, follow: false });
    expect(meta.referrer).toBe('no-referrer');
    expect(meta.title).toEqual({ absolute: expect.stringMatching(label) });
    expect(meta.openGraph).toMatchObject({
      ...SHARED_OPEN_GRAPH,
      locale: tag,
      title: expect.stringMatching(label),
      description: meta.description,
    });
    expect(meta.openGraph).not.toHaveProperty('url');
    expect(getRequestUser).not.toHaveBeenCalled();
  }
);
