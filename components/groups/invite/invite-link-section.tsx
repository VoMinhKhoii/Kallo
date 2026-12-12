'use client';

import { Check, Copy, Link2, Loader2, Pencil, X } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useState } from 'react';
import { toast } from 'sonner';
import { Input } from '@/components/ui/input';
import { useMyProfile, useSaveProfile } from '@/hooks/profile/use-profile';
import { ApiError } from '@/lib/core/errors/client';
import { isComposingKey } from '@/lib/core/ui/input-composition';
import {
  HANDLE_MIN_LENGTH,
  validateHandle,
} from '@/lib/domain/social/identity/handles';

/**
 * The signed-in user's shareable invite link. The profile (and its slug) is
 * auto-provisioned server-side, so there is no claim step — the link is ready
 * immediately. Only the end (the handle) is editable, in place: the link field
 * turns into the handle editor and the pencil/copy pair becomes save/cancel.
 */
export function InviteLinkSection() {
  const t = useTranslations('groups.invite');
  const locale = useLocale();
  const { data: profile, isLoading } = useMyProfile();
  const saveProfile = useSaveProfile();
  const [draft, setDraft] = useState<{ handle: string } | null>(null);
  const [copied, setCopied] = useState(false);

  if (isLoading || !profile) {
    return (
      <div className="h-[76px] rounded-xl bg-kallo-track motion-safe:animate-pulse" />
    );
  }

  const origin = typeof window === 'undefined' ? '' : window.location.origin;
  const inviteLink = `${origin}/${locale}/invite/${profile.handle}`;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(inviteLink);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error(t('linkCopyError'));
    }
  };

  const normalized = (draft?.handle ?? '')
    .trim()
    .toLowerCase()
    .replace(/^@+/, '');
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

  const startEdit = () => {
    setDraft({ handle: profile.handle });
  };

  return (
    <div className="space-y-1.5">
      <p className="flex items-center gap-1.5 px-1 font-medium font-sans-display text-[10px] text-kallo-text-muted uppercase tracking-[0.08em]">
        <Link2 className="size-icon-small" />
        {t('yourLink')}
      </p>

      <div className="flex items-stretch gap-2">
        {draft ? (
          <div className="relative flex-1">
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
              className="border-kallo-border bg-card pl-[70px] font-sans-display text-[13px] text-kallo-text"
            />
          </div>
        ) : (
          <Input
            readOnly
            value={inviteLink}
            onFocus={(event) => event.currentTarget.select()}
            aria-label={t('yourLink')}
            className="flex-1 border-kallo-border bg-card font-sans-display text-[13px] text-kallo-text"
          />
        )}

        {draft ? (
          <>
            <button
              type="button"
              onClick={save}
              disabled={!canSave}
              aria-label={t('save')}
              className="inline-flex shrink-0 items-center rounded-lg bg-kallo-btn px-3 text-kallo-btn-ink transition-colors hover:bg-kallo-btn/90 disabled:cursor-not-allowed disabled:opacity-40"
            >
              {saveProfile.isPending ? (
                <Loader2 className="size-icon-inline animate-spin" />
              ) : (
                <Check className="size-icon-inline" />
              )}
            </button>
            <button
              type="button"
              onClick={() => setDraft(null)}
              aria-label={t('cancel')}
              className="inline-flex shrink-0 items-center rounded-lg border border-kallo-border bg-card px-3 text-kallo-text-muted transition-colors hover:text-kallo-text"
            >
              <X className="size-icon-inline" />
            </button>
          </>
        ) : (
          <>
            <button
              type="button"
              onClick={startEdit}
              aria-label={t('editLink')}
              className="inline-flex shrink-0 items-center rounded-lg border border-kallo-border bg-card px-3 text-kallo-text-muted transition-colors hover:text-kallo-text"
            >
              <Pencil className="size-icon-small" />
            </button>
            <button
              type="button"
              onClick={copy}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-kallo-btn px-4 font-medium font-sans-display text-[13px] text-kallo-btn-ink transition-colors hover:bg-kallo-btn/90"
            >
              {copied ? (
                <>
                  <Check className="size-icon-small" />
                  {t('copied')}
                </>
              ) : (
                <>
                  <Copy className="size-icon-small" />
                  {t('copy')}
                </>
              )}
            </button>
          </>
        )}
      </div>

      <p
        aria-live="polite"
        className={`px-1 font-sans-display text-[11px] ${issue ? 'text-kallo-danger' : 'text-kallo-text-muted'}`}
      >
        {draft ? issue || t('editHint') : t('hint')}
      </p>
    </div>
  );
}
