'use client';

import { Check, Loader2, X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { toast } from 'sonner';
import { CircleError } from '@/components/groups/circle-error';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useMyProfile, useSaveProfile } from '@/hooks/profile/use-profile';
import { ApiError } from '@/lib/core/errors/client';
import { isComposingKey } from '@/lib/core/ui/input-composition';
import {
  HANDLE_MIN_LENGTH,
  validateHandle,
} from '@/lib/domain/social/identity/handles';

import { ShareInviteLink } from './share-invite-link';

/**
 * The signed-in user's shareable invite link. The profile (and its slug) is
 * auto-provisioned server-side, so there is no claim step — the link is ready
 * immediately. Only the end (the handle) is editable, in place: the link field
 * turns into the handle editor and the pencil/copy pair becomes save/cancel.
 */
export function InviteLinkSection() {
  const t = useTranslations('groups.invite');
  const {
    data: profile,
    isLoading,
    isError,
    refetch,
    isFetching,
  } = useMyProfile();
  const saveProfile = useSaveProfile();
  const [draft, setDraft] = useState<{ handle: string } | null>(null);
  if (isError)
    return (
      <CircleError
        compact
        isRetrying={isFetching}
        onRetry={() => void refetch()}
      />
    );
  if (isLoading || !profile) {
    return (
      <div className="h-[76px] rounded-xl bg-kallo-track motion-safe:animate-pulse" />
    );
  }

  if (!draft)
    return (
      <ShareInviteLink
        handle={profile.handle}
        onEdit={() => setDraft({ handle: profile.handle })}
      />
    );

  const normalized = draft.handle.trim().toLowerCase().replace(/^@+/, '');
  const validation =
    normalized.length === 0 ? null : validateHandle(normalized);
  const canSave =
    validation?.valid === true &&
    normalized !== profile.handle &&
    !saveProfile.isPending;

  let issue = '';
  if (
    validation &&
    !validation.valid &&
    normalized.length >= HANDLE_MIN_LENGTH
  ) {
    issue =
      validation.error === 'reserved' ? t('endReserved') : t('endInvalid');
  }

  const save = () => {
    if (!canSave) return;
    saveProfile.mutate(
      { handle: normalized },
      {
        onSuccess: () => {
          setDraft((current) => (current === draft ? null : current));
          toast.success(t('endSaved'));
        },
        onError: (error) => {
          const code = error instanceof ApiError ? error.code : null;
          toast.error(code === 'CONFLICT' ? t('endTaken') : t('endError'));
        },
      }
    );
  };

  return (
    <div className="space-y-1.5">
      <p className="font-medium text-kallo-text text-sm">{t('yourLink')}</p>

      <div className="flex items-stretch gap-1.5">
        <div className="relative min-w-0 flex-1">
          <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 font-sans-display text-[13px] text-kallo-text-muted">
            …/invite/
          </span>
          <Input
            value={draft.handle}
            onChange={(event) => setDraft({ handle: event.target.value })}
            onKeyDown={(event) => {
              if (isComposingKey(event.nativeEvent)) return;
              if (event.key === 'Enter') {
                event.preventDefault();
                save();
              }
              if (event.key === 'Escape') setDraft(null);
            }}
            aria-label={t('editTitle')}
            aria-invalid={Boolean(issue)}
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            maxLength={20}
            className="h-11 border-kallo-border bg-card pl-[70px] font-sans-display text-[13px] text-kallo-text"
          />
        </div>

        <Button
          size="icon"
          type="button"
          onClick={save}
          disabled={!canSave}
          aria-label={t('save')}
          className="size-11 rounded-xl"
        >
          {saveProfile.isPending ? (
            <Loader2 className="size-icon-inline animate-spin" />
          ) : (
            <Check className="size-icon-inline" />
          )}
        </Button>
        <Button
          size="icon"
          type="button"
          onClick={() => setDraft(null)}
          aria-label={t('cancel')}
          variant="ghost"
          className="size-11 rounded-xl"
        >
          <X className="size-icon-inline" />
        </Button>
      </div>
      <p
        aria-live="polite"
        className={`font-sans-display text-xs ${issue ? 'text-kallo-danger' : 'text-kallo-text-muted'}`}
      >
        {issue || t('editHint')}
      </p>
    </div>
  );
}
