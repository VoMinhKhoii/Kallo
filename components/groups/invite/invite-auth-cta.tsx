'use client';

import { useTranslations } from 'next-intl';
import { AuthProvider, useAuthDialog } from '@/components/auth/auth-provider';
import { LazyAuthDialog } from '@/components/auth/lazy-auth-dialog';

/**
 * Signed-out invite CTA that keeps auth ON the invite page. Instead of
 * teleporting to the marketing page (which erased the inviter at the moment of
 * commitment), the auth dialog opens here over the inviter's card, and `next`
 * round-trips the user straight back to this invite link — now signed in, so
 * the page resolves to Connect.
 */
function InviteAuthButton({ label }: { label?: string }) {
  const t = useTranslations('groups.connect');
  const { openDialog } = useAuthDialog();

  return (
    <button
      type="button"
      onClick={() => openDialog('sign-up')}
      className="inline-flex items-center justify-center rounded-xl bg-kallo-btn px-6 py-3 font-medium font-sans-display text-[15px] text-kallo-btn-ink shadow-kallo-btn/20 shadow-sm transition-colors hover:bg-kallo-btn/90"
    >
      {label ?? t('signIn')}
    </button>
  );
}

export function InviteAuthCta({
  label,
  next,
  googleClientId,
  turnstileSiteKey,
}: {
  next: string;
  label?: string;
  /** Resolved server-side by the invite page; see `AuthProvider`. */
  googleClientId: string | null;
  turnstileSiteKey: string | null;
}) {
  return (
    <AuthProvider
      next={next}
      googleClientId={googleClientId}
      turnstileSiteKey={turnstileSiteKey}
      initialTab="sign-up"
    >
      <InviteAuthButton label={label} />
      <LazyAuthDialog />
    </AuthProvider>
  );
}
