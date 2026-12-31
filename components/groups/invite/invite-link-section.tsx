'use client';

import { useTranslations } from 'next-intl';
import { useRef, useState } from 'react';
import { toast } from 'sonner';
import { InlineRetry } from '@/components/shared/inline-retry/inline-retry';
import { useLoadGate } from '@/components/shared/placeholder/use-load-gate';
import { useMyProfile, useSaveProfile } from '@/hooks/profile/use-profile';
import { ApiError } from '@/lib/core/errors/client';
import { cn } from '@/lib/core/ui/cn';
import {
  HANDLE_MIN_LENGTH,
  validateHandle,
} from '@/lib/domain/social/identity/handles';
import { InviteHandleEditor } from './invite-handle-editor';
import { ShareInviteLink } from './share-invite-link';

interface Draft {
  handle: string;
}

/**
 * The signed-in user's shareable invite link. The profile (and its slug) is
 * auto-provisioned server-side, so there is no claim step — the link is ready
 * immediately. Only the end (the handle) is editable, in place: the link field
 * turns into the handle editor and the pencil/copy pair becomes save/cancel.
 */
export function InviteLinkSection() {
  const t = useTranslations('groups.invite');
  const { data: profile, isError, isFetching, refetch } = useMyProfile();
  const saveProfile = useSaveProfile();
  const [failed, setFailed] = useState(false);
  const [draft, setDraft] = useState<Draft | null>(null);
  const latestDraft = useRef<Draft | null>(null);
  const [saveFailed, setSaveFailed] = useState<Draft | null>(null);
  const [taken, setTaken] = useState<ReadonlySet<string>>(() => new Set());
  const changeDraft = (next: Draft | null) => {
    latestDraft.current = next;
    setDraft(next);
  };
  if (isError && !failed) setFailed(true);
  const gate = useLoadGate(profile || failed ? true : undefined, {
    alone: true,
  });

  if (!profile || !gate.shown) {
    return (
      <div
        className={cn(
          'flex min-h-[76px] items-center justify-center rounded-xl bg-kallo-track px-4 pt-2.5',
          !failed && 'late-bone'
        )}
      >
        {failed ? (
          <InlineRetry
            message={t('loadError')}
            isRetrying={isFetching}
            onRetry={() => {
              if (!isFetching) void refetch({ cancelRefetch: false });
            }}
            className="-mb-0.5 font-sans-display leading-5"
          />
        ) : null}
      </div>
    );
  }

  if (!draft) {
    return (
      <ShareInviteLink
        handle={profile.handle}
        onEdit={() => changeDraft({ handle: profile.handle })}
      />
    );
  }

  const normalized = draft.handle.trim().toLowerCase().replace(/^@+/, '');
  const isTaken = taken.has(normalized);
  const validation =
    normalized.length === 0 ? null : validateHandle(normalized);
  const canSave =
    validation?.valid === true &&
    normalized !== profile.handle &&
    !isTaken &&
    !saveProfile.isPending;

  let issue = '';
  if (isTaken) {
    issue = t('endTaken');
  } else if (saveFailed === draft) {
    issue = t('endError');
  } else if (
    validation &&
    !validation.valid &&
    normalized.length >= HANDLE_MIN_LENGTH
  ) {
    issue =
      validation.error === 'reserved' ? t('endReserved') : t('endInvalid');
  }

  const save = () => {
    if (!canSave) return;
    const savedDraft = draft;
    const attempted = normalized;
    setSaveFailed(null);
    saveProfile.mutate(
      { handle: attempted },
      {
        onSuccess: () => {
          const current = latestDraft.current;
          if (current && current !== savedDraft) return;
          changeDraft(null);
          toast.success(t('endSaved'));
        },
        onError: (error) => {
          if (error instanceof ApiError && error.code === 'CONFLICT') {
            setTaken((current) => new Set(current).add(attempted));
            return;
          }
          setSaveFailed(savedDraft);
        },
      }
    );
  };

  return (
    <div className="space-y-1.5">
      <p className="font-medium text-kallo-text text-sm">{t('yourLink')}</p>
      <InviteHandleEditor
        value={draft.handle}
        issue={issue}
        canSave={canSave}
        saving={saveProfile.isPending}
        onChange={(handle) => changeDraft({ handle })}
        onSave={save}
        onCancel={() => changeDraft(null)}
      />
    </div>
  );
}
