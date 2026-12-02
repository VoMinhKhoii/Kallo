import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { defaultLocale } from '@/i18n/config';
import { safeError } from '@/lib/core/errors/safe-error';
import { getOnboardingProfile } from '@/lib/domain/onboarding/actions';
import { resolveRootLocale } from '@/lib/i18n/root-locale';
import { createClient } from '@/lib/infra/supabase/server';

// Deliberately blocking (`instant = false`): this page renders nothing — it
// only answers `/` with a redirect to the right locale, chosen from the
// session, the profile and the NEXT_LOCALE cookie. Blocking keeps that a real
// HTTP redirect instead of a static shell followed by a client-side one. It
// sits outside the locale root layout, under the bare one in this route group
// (Next 16.4 refuses a page with no root layout), so there is no shell anyway.
// Replaces `dynamic = 'force-dynamic'`, which Cache Components rejects.
export const instant = false;

export default async function RootPage() {
  const cookieStore = await cookies();
  const cookieLocale = cookieStore.get('NEXT_LOCALE')?.value ?? null;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  let profileLocale: string | null = null;
  if (user) {
    try {
      profileLocale = (await getOnboardingProfile())?.preferredLocale ?? null;
    } catch (error) {
      console.error('Failed to load onboarding profile:', safeError(error));
    }
  }

  const locale = resolveRootLocale({
    cookieLocale,
    defaultLocale,
    isAuthenticated: Boolean(user),
    profileLocale,
  });

  redirect(`/${locale}`);
}
