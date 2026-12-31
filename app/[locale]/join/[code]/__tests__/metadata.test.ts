import { expect, it, vi } from 'vitest';
import { SHARED_OPEN_GRAPH } from '@/lib/seo/open-graph';
import en from '@/messages/en/groups.json';
import viMessages from '@/messages/vi/groups.json';

const { getLocale, createClient } = vi.hoisted(() => ({
  getLocale: vi.fn(),
  createClient: vi.fn(),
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
vi.mock('@/lib/infra/supabase/server', () => ({ createClient }));

const { generateMetadata } = await import('../page');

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
    expect(createClient).not.toHaveBeenCalled();
  }
);
