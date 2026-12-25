import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { Suspense } from 'react';
import { AppShell } from '@/components/app/shell/app-shell';
import { AppShellSkeleton } from '@/components/app/shell/app-shell-skeleton';
import { EntitlementLifecycleSync } from '@/components/billing/activation/entitlement-lifecycle-sync';
import { PremiumGuardProvider } from '@/components/billing/premium-guard-provider';
import { AiConsentProvider } from '@/components/privacy/ai-consent-provider';
import { SharingChoiceProvider } from '@/components/privacy/sharing-choice-provider';
import { RegionalProvider } from '@/components/providers/regional-provider';
import { AppThemeProvider } from '@/components/providers/theme/app-theme-provider';
import { SettingsDialog } from '@/components/settings/dialog/settings-dialog';
import { getMyPublicProfile } from '@/lib/actions/groups/profile';
import { safeError } from '@/lib/core/errors/safe-error';
import { getBillingConfig } from '@/lib/domain/billing/billing';
import { getOnboardingProfile } from '@/lib/domain/onboarding/actions';
import { aiConsentStatus } from '@/lib/domain/privacy/consent-status';
import { externalAvatarUrl } from '@/lib/domain/social/identity/external-avatar-url';
import { getRequestUser } from '@/lib/infra/auth/session';
import {
  parseSidebarExpandMode,
  parseSidebarState,
  SIDEBAR_EXPAND_MODE_COOKIE,
  SIDEBAR_STATE_COOKIE,
} from '@/lib/sidebar/cookies';

interface AppLayoutProps {
  children: React.ReactNode;
}

/**
 * Every authenticated route renders inside this layout, and everything it
 * shows depends on the session. Under Cache Components a session read cannot
 * be part of the prerendered static shell, so it lives behind a `<Suspense>`
 * boundary: a direct visit paints `AppShellSkeleton` from static HTML at once
 * and the real shell + page stream in. Client navigations between app routes
 * never re-render this layout; each page's `loading.tsx` (or its own boundary)
 * is what shows while that page's data streams.
 *
 * A signed-out page load normally never gets here: `updateSession` (proxy)
 * answers it with an HTTP 307 to the sign-in dialog. What the proxy lets
 * through (a Supabase outage, a session ending mid-request) still
 * reaches the `redirect('/')` below — but a page rendering beside it may throw
 * its own "sign in" error first, which `error.tsx` catches.
 */
export default function AppLayout({ children }: Readonly<AppLayoutProps>) {
  return (
    <AppThemeProvider>
      <Suspense fallback={<AppShellSkeleton />}>
        <SessionAppShell>{children}</SessionAppShell>
      </Suspense>
    </AppThemeProvider>
  );
}

async function SessionAppShell({ children }: Readonly<AppLayoutProps>) {
  const user = await getRequestUser();

  if (!user) {
    redirect('/');
  }

  // Detect first session: last_sign_in_at ≈ created_at (within 1 minute)
  const createdMs = new Date(user.createdAt).getTime();
  const signInMs = user.lastSignInAt
    ? new Date(user.lastSignInAt).getTime()
    : createdMs;
  const isFirstSession = Math.abs(signInMs - createdMs) < 60_000;

  let profile = null;
  let shouldAsk: boolean | null = null;
  try {
    profile = await getOnboardingProfile();
    shouldAsk = profile?.shouldAskAutoShare === true;
  } catch (error) {
    console.error('Failed to load onboarding profile:', safeError(error));
  }
  const onboardingStep = profile?.onboardingStep ?? 0;

  // The editable profile ("what should we call you" + avatar) is the source of
  // truth for identity; OAuth metadata is only the pre-rename fallback.
  let publicProfile = null;
  try {
    publicProfile = await getMyPublicProfile(user.id);
  } catch (error) {
    console.error('Failed to load public profile:', safeError(error));
  }

  const metadataName =
    typeof user.userMetadata.display_name === 'string'
      ? user.userMetadata.display_name
      : typeof user.userMetadata.full_name === 'string'
        ? user.userMetadata.full_name
        : null;
  const displayName = publicProfile?.displayName ?? metadataName;

  // Effective avatar: uploaded photo / synced OAuth picture from the profile
  // row, else the raw OAuth metadata picture (pre-provision fallback).
  const avatarUrl =
    publicProfile?.avatarUrl ??
    externalAvatarUrl(
      user.userMetadata.avatar_url ?? user.userMetadata.picture
    );

  // Read sidebar UI prefs from cookies so the first paint matches the user's
  // saved state (no flash, no hydration mismatch). Falls back to sensible
  // defaults: open + click mode.
  // Read the kill-switch here rather than letting the client discover it from
  // an entitlements fetch: with enforcement off the guard provider skips that
  // request and never pulls the paywall chunk. Deliberately uncaught — a
  // misconfigured launch date must fail loudly, not quietly gate nothing.
  const { enforcementEnabled } = getBillingConfig();

  const cookieStore = await cookies();
  const initialSidebarState =
    parseSidebarState(cookieStore.get(SIDEBAR_STATE_COOKIE)?.value) ?? 'open';
  const initialSidebarExpandMode =
    parseSidebarExpandMode(
      cookieStore.get(SIDEBAR_EXPAND_MODE_COOKIE)?.value
    ) ?? 'click';

  return (
    <RegionalProvider
      country={profile?.countryOfResidence ?? null}
      weekStartsOn={profile?.weekStartsOn ?? null}
    >
      <AppShell
        onboardingStep={onboardingStep}
        initialProfile={profile}
        isFirstSession={isFirstSession}
        user={{ email: user.email ?? null, displayName, avatarUrl }}
        initialSidebarState={initialSidebarState}
        initialSidebarExpandMode={initialSidebarExpandMode}
      >
        <EntitlementLifecycleSync userId={user.id} />
        <PremiumGuardProvider
          userId={user.id}
          enforcementEnabled={enforcementEnabled}
        >
          <AiConsentProvider initialStatus={aiConsentStatus(profile)}>
            <SharingChoiceProvider
              userId={user.id}
              initialEnabled={profile?.autoShareToCircle ?? false}
              shouldAsk={shouldAsk}
            >
              {children}
              {/* Settings opens over any page via `?settings=`; inside the
              providers because its rows read AI consent and entitlements. */}
              <Suspense fallback={null}>
                <SettingsDialog
                  profile={profile}
                  userId={user.id}
                  email={user.email ?? null}
                />
              </Suspense>
            </SharingChoiceProvider>
          </AiConsentProvider>
        </PremiumGuardProvider>
      </AppShell>
    </RegionalProvider>
  );
}
