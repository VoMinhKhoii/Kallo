'use client';

import { useQuery } from '@tanstack/react-query';
import { Loader2 } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import {
  GHOST_BUTTON,
  SECONDARY_BUTTON,
} from '@/components/settings/chrome/controls';
import { SettingsRow } from '@/components/settings/chrome/group';
import { AppleLogo, GoogleLogo } from '@/components/shared/brand-logos';
import { InlineRetry } from '@/components/shared/inline-retry/inline-retry';
import { useQueryRetry } from '@/hooks/recovery/use-query-retry';
import { useAsyncAction } from '@/hooks/ui/use-async-action';
import { createClient } from '@/lib/infra/supabase/client';

/**
 * Linked sign-in methods: connect Google / Apple to the current account, or
 * disconnect them. This is the safe, deliberate path to "log in with any
 * method" — the user is already authenticated, so linking can't be used to take
 * over an account (unlike silent same-email auto-merge).
 *
 * The last remaining identity can't be removed (it would lock the user out).
 */
const OAUTH_PROVIDERS = [
  { key: 'google', label: 'Google', Logo: GoogleLogo },
  { key: 'apple', label: 'Apple', Logo: AppleLogo },
] as const;

type OAuthProviderKey = (typeof OAUTH_PROVIDERS)[number]['key'];

export function LinkedAccounts() {
  const t = useTranslations('settings.account');
  const locale = useLocale();
  const identitiesQuery = useQuery({
    queryKey: ['user-identities'],
    queryFn: async () => {
      const supabase = createClient();
      const { data, error } = await supabase.auth.getUserIdentities();
      if (error) throw error;
      return data?.identities ?? [];
    },
  });
  const { data: identities, isPending, refetch } = identitiesQuery;
  const { failed, retrying, retry } = useQueryRetry(identitiesQuery);
  const { pending, pendingKey, run } = useAsyncAction<OAuthProviderKey>();
  const update = (provider: OAuthProviderKey) => {
    const identity = identities?.find((i) => i.provider === provider);
    if (!identities || (identity && identities.length <= 1)) return;
    return run(
      async () => {
        const { auth } = createClient();
        if (identity) {
          const { error } = await auth.unlinkIdentity(identity);
          if (error) throw error;
          await refetch();
          return;
        }
        const next = `/${locale}/settings`;
        const redirectTo = `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}`;
        const { error } = await auth.linkIdentity({
          provider,
          options: { redirectTo },
        });
        if (error) throw error;
      },
      {
        key: provider,
        keepPendingOnSuccess: !identity,
        logLabel: identity
          ? '[linked-accounts] unlinkIdentity failed'
          : '[linked-accounts] linkIdentity failed',
        errorMessage: identity
          ? t('linkedDisconnectError')
          : t('linkedConnectError'),
      }
    );
  };

  const total = identities?.length ?? 0;

  if (isPending && !failed) {
    // Until identities resolve we don't know what's linked — show a
    // placeholder rather than rendering every provider as "Connect".
    return (
      <p className="py-4 text-[13px] text-kallo-text-muted">
        {t('linkedLoading')}
      </p>
    );
  }

  if (failed) {
    return (
      <InlineRetry
        layout="adjacent"
        className="py-4"
        message={t('linkedLoadError')}
        onRetry={retry}
        isRetrying={retrying}
      />
    );
  }

  return (
    <section
      aria-label={t('linkedTitle')}
      className="flex flex-col divide-y divide-kallo-border"
    >
      {OAUTH_PROVIDERS.map(({ key, label, Logo }) => {
        const identity = identities?.find((i) => i.provider === key) ?? null;
        const linked = Boolean(identity);
        const busy = pendingKey === key;
        const action = linked ? t('linkedDisconnect') : t('linkedConnect');
        const isLast = total <= 1;

        return (
          <SettingsRow
            key={key}
            label={
              <span className="flex items-center gap-2.5">
                <Logo className="size-4 shrink-0 text-kallo-text" />
                {label}
              </span>
            }
          >
            <button
              type="button"
              onClick={() => update(key)}
              disabled={pending || (linked && isLast)}
              aria-busy={busy}
              aria-label={`${action} ${label}`}
              className={linked ? GHOST_BUTTON : SECONDARY_BUTTON}
            >
              {busy && <Loader2 aria-hidden className="size-4 animate-spin" />}
              {action}
            </button>
          </SettingsRow>
        );
      })}
    </section>
  );
}
