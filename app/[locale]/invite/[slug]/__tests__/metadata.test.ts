import { expect, it, vi } from 'vitest';
import { SHARED_OPEN_GRAPH } from '@/lib/seo/open-graph';
import en from '@/messages/en/groups.json';
import viMessages from '@/messages/vi/groups.json';

const { getLocale, getProfileBySlug } = vi.hoisted(() => ({
  getLocale: vi.fn(),
  getProfileBySlug: vi.fn(),
}));
vi.mock('next-intl/server', () => ({
  getLocale,
  getTranslations: async (namespace: string) => {
    expect(namespace).toBe('groups.connect');
    const messages = (await getLocale()) === 'vi' ? viMessages : en;
    return (key: keyof typeof en.connect) => messages.connect[key];
  },
}));
vi.mock('@/lib/actions/groups/profile', () => ({ getProfileBySlug }));
vi.mock('@/lib/actions/groups/friendship', () => ({}));
vi.mock('@/components/groups/invite/invite-auth-cta', () => ({}));
vi.mock('@/components/groups/invite/connect-panel', () => ({}));
vi.mock('@/lib/infra/supabase/server', () => ({}));

const { generateMetadata } = await import('../page');

it.each([
  ['en', 'en_US', /friend/i],
  ['vi', 'vi_VN', /kết bạn/i],
] as const)(
  'labels the %s link as a friend invite without loading anyone',
  async (locale, tag, label) => {
    getLocale.mockResolvedValue(locale);
    const meta = await generateMetadata();
    expect(meta.robots).toEqual({ index: false, follow: false });
    expect(meta.title).toEqual({ absolute: expect.stringMatching(label) });
    expect(meta.openGraph).toMatchObject({
      ...SHARED_OPEN_GRAPH,
      locale: tag,
      title: expect.stringMatching(label),
      description: meta.description,
    });
    expect(meta.openGraph).not.toHaveProperty('url');
    expect(getProfileBySlug).not.toHaveBeenCalled();
  }
);
