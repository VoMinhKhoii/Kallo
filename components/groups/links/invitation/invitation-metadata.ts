import type { Metadata } from 'next';
import { getLocale, getTranslations } from 'next-intl/server';
import { io } from 'next/cache';
import { defaultLocale, isLocale } from '@/i18n/config';
import { previewInvitation } from '@/lib/actions/invites/invitation';
import { inviterLocale } from '@/lib/actions/invites/resolve';
import { openGraphLocale, SHARED_OPEN_GRAPH } from '@/lib/seo/open-graph';
import { SITE_URL } from '@/lib/seo/site';

export async function invitationMetadata(
  ref: string | null,
  path: string
): Promise<Metadata> {
  await io();
  const invitation = ref && (await previewInvitation(ref, null));
  const chosen =
    (invitation && (await inviterLocale(ref))) || (await getLocale());
  const locale = isLocale(chosen) ? chosen : defaultLocale;
  const t = await getTranslations({ locale, namespace: 'groups.invitation' });
  const title = !invitation
    ? t('cardNeutral')
    : invitation.kind === 'group'
      ? t('cardGroup', { name: invitation.name })
      : t('cardFriend', { from: invitation.from });
  const description = t('about');
  return {
    title: { absolute: title },
    description,
    robots: { index: false, follow: false },
    openGraph: {
      ...SHARED_OPEN_GRAPH,
      url: SITE_URL + path,
      title,
      description,
      locale: openGraphLocale(locale),
    },
  };
}
