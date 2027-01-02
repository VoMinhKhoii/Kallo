'use client';

import { Check, Loader2, X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useId } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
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
