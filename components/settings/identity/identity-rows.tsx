'use client';

import { Check, Loader2 } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useState } from 'react';
import { toast } from 'sonner';
import { FIELD_CLASS } from '@/components/settings/chrome/controls';
import { SettingsRow } from '@/components/settings/chrome/group';
import { Bone } from '@/components/shared/placeholder/bones';
import { useLoadGate } from '@/components/shared/placeholder/use-load-gate';
import { RetryAction } from '@/components/shared/surface-state/retry-action';
import { SurfaceState } from '@/components/shared/surface-state/surface-state';
import { useMyProfile, useRenameProfile } from '@/hooks/profile/use-profile';
import { SYSTEM_CAST } from '@/lib/brand/illustrations/casts/system';
import { keptQueryData } from '@/lib/core/errors/kept-query-data';
import { isComposingKey } from '@/lib/core/ui/input-composition';
import { AvatarField } from './avatar-field';
import { InviteLinkRow } from './invite-link-row';

const DISPLAY_NAME_MAX = 50;

/**
 * Identity rows: avatar photo, "what should we call you" and the invite link,
 * as hairline-divided rows inside the Profile group (no card wrappers of their
 * own). Renaming re-derives the invite handle server-side, so the link row
 * sits right under the name and warns that old links stop working.
 */
export function IdentityRows({ userId }: { userId: string }) {
  const t = useTranslations('settings.identity');
  const common = useTranslations('common');
  const locale = useLocale();
  const query = useMyProfile(userId);
  const kept = keptQueryData(query);
  const profile = kept.data?.userId === userId ? kept.data : undefined;
  const gate = useLoadGate(kept.data || kept.failed ? true : undefined, {
    alone: true,
  });
  const rename = useRenameProfile();
  const [draft, setDraft] = useState<{ name: string } | null>(null);
  const [rejected, setRejected] = useState<{ name: string } | null>(null);

  if (!profile && (kept.failed || kept.data)) {
    return (
      <SurfaceState
        cast={SYSTEM_CAST}
        kind="error"
        title={t('loadError')}
        className="flex-1"
        action={
          <RetryAction
            label={common('retry')}
            isRetrying={query.isFetching}
            onRetry={() => {
              if (!query.isFetching) void query.refetch();
            }}
          />
        }
      />
    );
  }

  if (!profile || !gate.shown) {
    return (
      <>
        <div className="py-4">
          <Bone className="h-4 w-40" />
        </div>
        <div className="py-4">
          <Bone className="h-4 w-48" />
        </div>
      </>
    );
  }

  const saved = profile.displayName ?? '';
  const value = draft?.name ?? saved;
  const dirty = value.trim() !== saved && value.trim().length > 0;
  const saveFailed = draft !== null && rejected === draft;

  const origin = typeof window === 'undefined' ? '' : window.location.origin;
  const inviteLink = `${origin}/${locale}/invite/${profile.handle}`;

  const handleSave = () => {
    if (!dirty || rename.isPending) return;
    const submitted = draft;
    setRejected(null);
    rename.mutate(value.trim(), {
      onSuccess: () => {
        setDraft((current) => (current === submitted ? null : current));
        toast.success(t('nameSaved'));
      },
      onError: (error) => {
        console.error('[identity-rows] rename failed', error);
        setRejected(submitted);
      },
    });
  };

  return (
    <>
      <SettingsRow label={t('avatarLabel')}>
        <AvatarField profile={profile} />
      </SettingsRow>

      <SettingsRow label={t('nameLabel')} htmlFor="identity-display-name">
        <div className="w-full sm:w-auto">
          <div className="flex w-full items-stretch gap-2 sm:w-auto">
            <input
              id="identity-display-name"
              type="text"
              value={value}
              onChange={(event) => setDraft({ name: event.target.value })}
              onKeyDown={(event) => {
                if (isComposingKey(event.nativeEvent)) return;
                if (event.key === 'Enter') {
                  event.preventDefault();
                  handleSave();
                }
              }}
              placeholder={t('namePlaceholder')}
              autoComplete="off"
              maxLength={DISPLAY_NAME_MAX}
              aria-invalid={saveFailed || undefined}
              aria-describedby={saveFailed ? 'identity-name-error' : undefined}
              className={`${FIELD_CLASS} sm:w-56`}
            />
            <button
              type="button"
              onClick={handleSave}
              disabled={!dirty || rename.isPending}
              aria-busy={rename.isPending}
              aria-label={t('nameSave')}
              className="inline-flex size-9 shrink-0 items-center justify-center rounded-lg bg-kallo-btn font-medium text-kallo-btn-ink transition-colors hover:bg-kallo-btn/90 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {rename.isPending ? (
                <Loader2 className="size-icon-inline animate-spin" />
              ) : (
                <Check className="size-icon-inline" />
              )}
            </button>
          </div>
          {saveFailed && (
            <p
              id="identity-name-error"
              role="alert"
              className="mt-2 text-detail text-kallo-error leading-5"
            >
              {t('nameError')}
            </p>
          )}
        </div>
      </SettingsRow>

      <InviteLinkRow link={inviteLink} />
    </>
  );
}
