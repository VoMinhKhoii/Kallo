'use client';

import { useLocale, useTranslations } from 'next-intl';
import { useCallback, useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { useAuthDialog } from '@/components/auth/auth-provider';
import { useRouter } from '@/i18n/navigation';
import { isDuplicateEmailError } from '@/lib/infra/auth/duplicate-email';
import {
  createNoncePair,
  type GoogleCredentialResponse,
  loadGoogleIdentity,
} from '@/lib/infra/auth/google-identity';
import { safeNextPath } from '@/lib/infra/auth/safe-next';
import { createClient } from '@/lib/infra/supabase/client';

const POPUP_SETTLE_MS = 250;

export function useGoogleIdentity() {
  const t = useTranslations('auth.dialog');
  const locale = useLocale();
  const router = useRouter();
  const { next, googleClientId, closeDialog } = useAuthDialog();

  const containerRef = useRef<HTMLDivElement>(null);
  const rawNonceRef = useRef<string | null>(null);
  const exchangingRef = useRef(false);
  const focusWatcherRef = useRef<(() => void) | null>(null);
  const [loading, setLoading] = useState(false);

  const exchangeRef = useRef<(idToken: string) => Promise<void>>(
    async () => {}
  );

  const exchange = useCallback(
    async (idToken: string) => {
      exchangingRef.current = true;
      setLoading(true);
      try {
        const supabase = createClient();
        const { error } = await supabase.auth.signInWithIdToken({
          provider: 'google',
          token: idToken,
          ...(rawNonceRef.current ? { nonce: rawNonceRef.current } : {}),
        });

        if (error) {
          console.error('[google-sign-in] signInWithIdToken failed', error);
          toast.error(
            isDuplicateEmailError(error.message)
              ? t('accountExists')
              : t('googleError')
          );
          exchangingRef.current = false;
          setLoading(false);
          return;
        }

        closeDialog();
        const safeNext = safeNextPath(next);
        if (safeNext) {
          window.location.assign(safeNext);
          return;
        }
        router.push('/logging');
        router.refresh();
      } catch (thrown) {
        console.error('[google-sign-in] ID token exchange threw', thrown);
        toast.error(t('googleError'));
        exchangingRef.current = false;
        setLoading(false);
      }
    },
    [closeDialog, next, router, t]
  );
  useEffect(() => {
    exchangeRef.current = exchange;
  }, [exchange]);

  useEffect(() => {
    if (!googleClientId) {
      console.warn(
        '[google-sign-in] GOOGLE_WEB_CLIENT_ID is unset — using the redirect flow. ' +
          'Set it in .env.local (or the Cloud Run env) and restart the server.'
      );
      return;
    }
    let cancelled = false;
    const container = containerRef.current;

    (async () => {
      try {
        const [google, nonce] = await Promise.all([
          loadGoogleIdentity(),
          createNoncePair(),
        ]);
        if (cancelled || !container) return;
        rawNonceRef.current = nonce.raw;

        google.initialize({
          client_id: googleClientId,
          nonce: nonce.hashed,
          auto_select: false,
          cancel_on_tap_outside: true,
          callback: (response: GoogleCredentialResponse) => {
            if (!response.credential) return;
            void exchangeRef.current(response.credential);
          },
          error_callback: (error) => {
            console.error('[google-sign-in] GIS error', error);
            exchangingRef.current = false;
            setLoading(false);
          },
        });

        google.renderButton(container, {
          type: 'standard',
          theme: 'outline',
          size: 'large',
          text: 'continue_with',
          locale,
        });
        for (const node of container.querySelectorAll<HTMLElement>(
          '[tabindex], [role="button"]'
        )) {
          node.tabIndex = -1;
        }
      } catch (error) {
        console.error('[google-sign-in] GIS unavailable', error);
      }
    })();

    return () => {
      cancelled = true;
      container?.replaceChildren();
    };
  }, [googleClientId, locale]);

  const openPicker = useCallback((): boolean => {
    const container = containerRef.current;
    const button = container?.querySelector<HTMLElement>(
      '[role="button"], button'
    );
    if (!button) {
      console.warn(
        '[google-sign-in] GIS rendered no clickable button — using the redirect flow. ' +
          `Check for a [GSI_LOGGER] origin error above; ${window.location.origin} ` +
          'must be an Authorized JavaScript origin on the OAuth client. ' +
          `(container children: ${container?.childElementCount ?? 'no container'})`
      );
      return false;
    }
    button.click();
    return true;
  }, []);

  const signIn = useCallback((): boolean => {
    setLoading(true);
    if (!openPicker()) {
      setLoading(false);
      return false;
    }

    const onFocus = () => {
      window.removeEventListener('focus', onFocus);
      focusWatcherRef.current = null;
      setTimeout(() => {
        if (!exchangingRef.current) setLoading(false);
      }, POPUP_SETTLE_MS);
    };
    focusWatcherRef.current = onFocus;
    window.addEventListener('focus', onFocus);
    return true;
  }, [openPicker]);

  useEffect(
    () => () => {
      if (focusWatcherRef.current) {
        window.removeEventListener('focus', focusWatcherRef.current);
        focusWatcherRef.current = null;
      }
    },
    []
  );

  return { containerRef, loading, setLoading, signIn };
}
