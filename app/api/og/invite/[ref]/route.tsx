import { ImageResponse } from '@vercel/og';
import { getTranslations } from 'next-intl/server';
import { type NextRequest, NextResponse } from 'next/server';
import { previewInvitation } from '@/lib/actions/invites/invitation';
import { inviterLocale } from '@/lib/actions/invites/resolve';
import { handleRouteError } from '@/lib/api/respond';
import { assertRateLimit } from '@/lib/infra/rate-limit/limiter/limiter';
import { getRequestIp } from '@/lib/infra/security/request-ip';
import { loadOgFonts } from '@/lib/seo/og/fonts';
import { SITE_URL } from '@/lib/seo/site';
import { InviteCard } from './_components/invite-card';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ ref: string }> }
) {
  try {
    const ip = getRequestIp(request);
    if (ip) await assertRateLimit('inviteLookupIp', { kind: 'ip', value: ip });
    const { ref } = await params;
    const invitation = await previewInvitation(ref, null);
    if (!invitation)
      return NextResponse.redirect(`${SITE_URL}/og-image.png`, {
        headers: { 'Cache-Control': 'no-store' },
      });
    const [locale, { lora }] = await Promise.all([
      inviterLocale(ref),
      loadOgFonts(),
    ]);
    const t = await getTranslations({
      locale: locale === 'vi' ? 'vi' : 'en',
      namespace: 'groups.invitation',
    });
    const words =
      invitation.kind === 'group'
        ? {
            above: t('groupOpen', { from: invitation.from }),
            name: invitation.name,
          }
        : { name: invitation.from, below: t('friendOpen') };
    const response = new ImageResponse(<InviteCard {...words} />, {
      width: 1200,
      height: 630,
      fonts: [{ name: 'Lora', data: lora, weight: 400, style: 'normal' }],
    });
    response.headers.set('Cache-Control', 'no-store');
    return response;
  } catch (error) {
    return handleRouteError(error);
  }
}
