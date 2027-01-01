'use client';

import { Check, Loader2, Pencil, X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useId, useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useRenameProfile } from '@/hooks/profile/use-profile';
import { cn } from '@/lib/core/ui/cn';
import { isComposingKey } from '@/lib/core/ui/input-composition';

interface InviteFieldEditorProps {
  field: 'handle' | 'name';
  value: string;
  issue: string;
  canSave: boolean;
  saving: boolean;
  onChange: (value: string) => void;
  onSave: () => void;
  onCancel: () => void;
}

export function InviteFieldEditor({
  field,
  value,
  issue,
  canSave,
  saving,
  onChange,
  onSave,
  onCancel,
}: InviteFieldEditorProps) {
  const t = useTranslations('groups.invite');
  const hintId = useId();
  const isName = field === 'name';
  const locked = isName && saving;

  return (
    <>
      <div className="flex items-stretch gap-1.5">
        <div className="relative min-w-0 flex-1">
          {!isName && (
            <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 font-sans-display text-[13px] text-kallo-text-muted">
              …/invite/
            </span>
          )}
          <Input
            autoFocus
            value={value}
            onChange={(event) => onChange(event.target.value)}
            onKeyDown={(event) => {
              if (isComposingKey(event.nativeEvent)) return;
              if (event.key === 'Enter') {
                event.preventDefault();
                onSave();
              }
              if (!locked && event.key === 'Escape') onCancel();
            }}
            aria-label={isName ? t('appearTitle') : t('editTitle')}
            placeholder={isName ? t('appearPlaceholder') : undefined}
            readOnly={locked}
            aria-invalid={Boolean(issue)}
            aria-describedby={hintId}
            autoComplete="off"
            autoCapitalize={isName ? 'words' : 'none'}
            spellCheck={false}
            maxLength={isName ? 50 : 20}
            className={cn(
              'h-11 border-kallo-border bg-card font-sans-display text-kallo-text',
              isName ? 'text-sm' : 'pl-[70px] text-[13px]'
            )}
          />
        </div>
        <Button
          type="button"
          size="icon"
          onClick={onSave}
          disabled={!canSave}
          aria-label={t('save')}
          className="size-11 rounded-xl"
        >
          {saving ? (
            <Loader2 className="size-icon-inline animate-spin" />
          ) : (
            <Check className="size-icon-inline" />
          )}
        </Button>
        <Button
          type="button"
          size="icon"
          variant="ghost"
          onClick={onCancel}
          disabled={locked}
          aria-label={t('cancel')}
          className="size-11 rounded-xl"
        >
          <X className="size-icon-inline" />
        </Button>
      </div>
      <p
        id={hintId}
        aria-live="polite"
        className={cn(
          'font-sans-display text-xs',
          issue ? 'text-kallo-error' : 'text-kallo-text-muted'
        )}
      >
        {issue || (isName ? t('appearHint') : t('editHint'))}
      </p>
    </>
  );
}

export function InviteDisplayName({ name }: { name: string | null }) {
  const t = useTranslations('groups.invite');
  const rename = useRenameProfile();
  const valueId = useId();
  const [draft, setDraft] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const current = name?.trim() || '';
  const next = draft?.trim() || '';
  const canSave = next !== current && !rename.isPending;

  function edit(value: string | null) {
    setFailed(false);
    setDraft(value);
  }

  function save() {
    if (!canSave || draft === null) return;
    setFailed(false);
    rename.mutate(next || null, {
      onSuccess: () => {
        edit(null);
        toast.success(t('appearSaved'));
      },
      onError: () => setFailed(true),
    });
  }

  return (
    <div className="space-y-1.5">
      <p className="font-medium text-kallo-text text-sm">{t('appearTitle')}</p>
      {draft === null ? (
        <button
          type="button"
          className="flex min-h-11 w-full min-w-0 items-center gap-2 rounded-xl border border-kallo-border bg-card px-3 text-left text-sm hover:bg-kallo-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-kallo-accent"
          onClick={() => edit(current)}
          aria-label={t('appearEdit')}
          aria-describedby={valueId}
        >
          <span
            id={valueId}
            className={cn(
              'min-w-0 flex-1 truncate',
              current ? 'text-kallo-text' : 'text-kallo-text-muted'
            )}
          >
            {current || t('appearFallback')}
          </span>
          <Pencil className="size-icon-inline text-kallo-text-muted" />
        </button>
      ) : (
        <InviteFieldEditor
          field="name"
          value={draft}
          issue={failed ? t('appearError') : ''}
          canSave={canSave}
          saving={rename.isPending}
          onChange={edit}
          onSave={save}
          onCancel={() => edit(null)}
        />
      )}
    </div>
  );
}
