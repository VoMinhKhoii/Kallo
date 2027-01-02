'use client';

import { useTranslations } from 'next-intl';
import { useId, useState } from 'react';
import { toast } from 'sonner';
import { useRenameProfile } from '@/hooks/profile/use-profile';
import { isComposingKey } from '@/lib/core/ui/input-composition';

export function InviteDisplayName({ name }: { name: string | null }) {
  const t = useTranslations('groups.invite');
  const rename = useRenameProfile();
  const id = useId();
  const [draft, setDraft] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const saved = name?.trim() ?? '';
  const value = draft ?? saved;
  const next = value.trim();
  const changed = next !== '' && next !== saved;

  function save() {
    if (!changed || rename.isPending) return;
    setFailed(false);
    rename.mutate(next, {
      onSuccess: () => {
        setDraft((current) => (current === draft ? null : current));
        toast.success(t('appearSaved'));
      },
      onError: (error) => {
        console.error('Could not rename profile', error);
        setFailed(true);
      },
    });
  }

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        save();
      }}
    >
      <label htmlFor={id} className="text-kallo-text-muted text-sm">
        {t('appearTitle')}
      </label>
      <div className="flex h-11 items-center gap-3 border-kallo-border border-b focus-within:border-kallo-text">
        <input
          id={id}
          value={value}
          onChange={(event) => {
            setFailed(false);
            setDraft(event.target.value);
          }}
          onKeyDown={(event) => {
            if (event.key === 'Enter' && isComposingKey(event.nativeEvent))
              event.preventDefault();
          }}
          placeholder={t('appearPlaceholder')}
          autoComplete="off"
          autoCapitalize="words"
          spellCheck={false}
          maxLength={50}
          aria-invalid={failed || undefined}
          aria-describedby={failed ? `${id}-error` : undefined}
          className="h-full min-w-0 flex-1 bg-transparent text-base text-kallo-text placeholder:text-kallo-text-muted focus:outline-none"
        />
        {changed && (
          <button
            type="submit"
            disabled={rename.isPending}
            className="h-full shrink-0 font-semibold text-kallo-text text-sm disabled:opacity-50"
          >
            {t('save')}
          </button>
        )}
      </div>
      {failed && (
        <p
          id={`${id}-error`}
          role="alert"
          className="mt-1.5 text-kallo-error text-xs"
        >
          {t('appearError')}
        </p>
      )}
    </form>
  );
}
