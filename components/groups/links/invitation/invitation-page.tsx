import { getLocale } from 'next-intl/server';
import { headers } from 'next/headers';
import { Suspense } from 'react';
import { AuthProvider } from '@/components/auth/auth-provider';
import { LazyAuthDialog } from '@/components/auth/lazy-auth-dialog';
import { PremiumGuardProvider } from '@/components/billing/premium-guard-provider';
import { AppThemeProvider } from '@/components/providers/theme/app-theme-provider';
import { previewInvitation } from '@/lib/actions/invites/invitation';
import { deviceFrom } from '@/lib/app-links/open-app';
import { getBillingConfig } from '@/lib/domain/billing/billing';
import { googleWebClientId } from '@/lib/infra/auth/google-client-id';
import { getRequestUser } from '@/lib/infra/auth/session';
import { turnstileSiteKey } from '@/lib/infra/security/turnstile';
import { SITE_URL } from '@/lib/seo/site';
import { InvitationFrame } from './invitation-frame';
import { UnavailableInvitation } from './invitation-parts';
import { SignedInInvitation } from './signed-in-invitation';
import { SignedOutInvitation } from './signed-out-invitation';

interface InvitationPageProps {
  invite: Promise<{ ref: string | null; path: string }>;
}

export function InvitationPage({ invite }: InvitationPageProps) {
  return (
    <AppThemeProvider>
      <InvitationFrame>
        <Suspense
          fallback={
            <div
              aria-busy="true"
              className="h-10 w-48 rounded-xl bg-kallo-track motion-safe:animate-pulse"
            />
          }
        >
          <InvitationContent invite={invite} />
        </Suspense>
      </InvitationFrame>
    </AppThemeProvider>
  );
}

async function InvitationContent({ invite }: InvitationPageProps) {
  const [{ ref, path }, user, request, locale] = await Promise.all([
    invite,
    getRequestUser(),
    headers(),
    getLocale(),
  ]);
  const invitation = ref && (await previewInvitation(ref, user?.id ?? null));
  if (!invitation) return <UnavailableInvitation signedIn={Boolean(user)} />;
  const props = {
    inviteRef: ref,
    initial: invitation,
    device: deviceFrom(request.get('user-agent')),
    returnUrl: SITE_URL + path,
  };
  return user ? (
    <PremiumGuardProvider
      userId={user.id}
      enforcementEnabled={getBillingConfig().enforcementEnabled}
    >
      <SignedInInvitation key={ref + user.id} {...props} />
    </PremiumGuardProvider>
  ) : (
    <AuthProvider
      next={`/${locale}${path}`}
      googleClientId={googleWebClientId()}
      turnstileSiteKey={turnstileSiteKey()}
      initialTab="sign-up"
    >
      <SignedOutInvitation {...props} />
      <LazyAuthDialog />
    </AuthProvider>
  );
}
