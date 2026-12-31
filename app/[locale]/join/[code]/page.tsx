import type { Metadata } from 'next';
import { getLocale, getTranslations } from 'next-intl/server';
import { Suspense } from 'react';
import { PremiumGuardProvider } from '@/components/billing/premium-guard-provider';
import { InviteAuthCta } from '@/components/groups/invite/invite-auth-cta';
import { GroupInvitation } from '@/components/groups/links/group-invitation';
import { AppThemeProvider } from '@/components/providers/theme/app-theme-provider';
import { defaultLocale, isLocale } from '@/i18n/config';
import { uuidSchema } from '@/lib/core/validation/primitives';
import { getBillingConfig } from '@/lib/domain/billing/billing';
import { googleWebClientId } from '@/lib/infra/auth/google-client-id';
import { getRequestUser } from '@/lib/infra/auth/session';
import { turnstileSiteKey } from '@/lib/infra/security/turnstile';
import { openGraphLocale, SHARED_OPEN_GRAPH } from '@/lib/seo/open-graph';

type Props = { params: Promise<{ locale: string; code: string }> };

export async function generateMetadata(): Promise<Metadata> {
  const [locale, t] = await Promise.all([
    getLocale(),
    getTranslations('groups.groupLink'),
  ]);
  const title = t('metaTitle');
  const description = t('metaDescription');
  return {
    title: { absolute: title },
    description,
    referrer: 'no-referrer',
    robots: { index: false, follow: false },
    openGraph: {
      ...SHARED_OPEN_GRAPH,
      title,
      description,
      locale: openGraphLocale(isLocale(locale) ? locale : defaultLocale),
    },
  };
}

export default function GroupInvitePage({ params }: Props) {
  return (
    <AppThemeProvider>
      <main className="flex min-h-dvh items-center justify-center bg-kallo-surface px-5 py-12">
        <div className="flex w-full max-w-sm flex-col items-center gap-5 text-center font-sans-display text-kallo-text">
          <Suspense
            fallback={
              <div
                aria-busy="true"
                className="h-24 w-full animate-pulse rounded-xl bg-kallo-track"
              />
            }
          >
            <Invitation params={params} />
          </Suspense>
        </div>
      </main>
    </AppThemeProvider>
  );
}

async function Invitation({ params }: Props) {
  const { locale, code } = await params;
  const t = await getTranslations('groups.groupLink');
  const parsed = uuidSchema.safeParse(code);
  if (!parsed.success) return <h1>{t('expired')}</h1>;
  const user = await getRequestUser();
  return (
    <>
      {!user ? (
        <>
          <h1 className="font-serif text-2xl tracking-tight">{t('title')}</h1>
          <p className="text-kallo-text-muted text-sm leading-relaxed">
            {t('signedOut')}
          </p>
          <InviteAuthCta
            label={t('signIn')}
            next={`/${locale}/join/${parsed.data}`}
            googleClientId={googleWebClientId()}
            turnstileSiteKey={turnstileSiteKey()}
          />
        </>
      ) : (
        <PremiumGuardProvider
          userId={user.id}
          enforcementEnabled={getBillingConfig().enforcementEnabled}
        >
          <GroupInvitation
            key={parsed.data + user.id}
            code={parsed.data}
            viewerId={user.id}
          />
        </PremiumGuardProvider>
      )}
      <a
        href={`nham://invite/g/${parsed.data}`}
        className="inline-flex min-h-11 items-center text-kallo-text-muted text-sm underline md:hidden"
      >
        {t('openApp')}
      </a>
    </>
  );
}
