'use client';

import { useTranslations } from 'next-intl';
import { useRef, useState } from 'react';
import { toast } from 'sonner';
import { InlineRetry } from '@/components/shared/inline-retry/inline-retry';
import { useMyProfile, useSaveProfile } from '@/hooks/profile/use-profile';
import { ApiError } from '@/lib/core/errors/client';
import { cn } from '@/lib/core/ui/cn';
import {
  HANDLE_MIN_LENGTH,
  validateHandle,
} from '@/lib/domain/social/identity/handles';
import { InviteDisplayName } from './invite-display-name';
import { InviteFieldEditor } from './invite-field-editor';
import { ShareInviteLink } from './share-invite-link';

interface Draft {
  handle: string;
}

export function InviteLinkSection() {
  const t = useTranslations('groups.invite');
  const { data: profile, isError, isFetching, refetch } = useMyProfile();
  const [failed, setFailed] = useState(false);
  if (isError && !failed) setFailed(true);

  if (!profile) {
    return (
      <div
        className={cn(
          'flex min-h-[76px] items-center justify-center rounded-xl bg-kallo-track px-4 pt-2.5',
          !failed && 'motion-safe:animate-pulse'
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

  return (
    <div className="space-y-4 font-sans-display">
      <InviteDisplayName name={profile.displayName} />
      <InviteLinkField handle={profile.handle} />
    </div>
  );
}

function InviteLinkField({ handle }: { handle: string }) {
  const t = useTranslations('groups.invite');
  const saveProfile = useSaveProfile();
  const [draft, setDraft] = useState<Draft | null>(null);
  const latestDraft = useRef<Draft | null>(null);
  const [saveFailed, setSaveFailed] = useState<Draft | null>(null);
  const [taken, setTaken] = useState<ReadonlySet<string>>(() => new Set());
  const changeDraft = (next: Draft | null) => {
    latestDraft.current = next;
    setDraft(next);
  };

  if (!draft) {
    return (
      <ShareInviteLink handle={handle} onEdit={() => changeDraft({ handle })} />
    );
  }

  const normalized = draft.handle.trim().toLowerCase().replace(/^@+/, '');
  const isTaken = taken.has(normalized);
  const validation =
    normalized.length === 0 ? null : validateHandle(normalized);
  const canSave =
    validation?.valid === true &&
    normalized !== handle &&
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
      <InviteFieldEditor
        field="handle"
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
