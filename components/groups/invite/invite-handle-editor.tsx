'use client';

import { Check, Loader2, X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useId } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/core/ui/cn';
import { isComposingKey } from '@/lib/core/ui/input-composition';

interface InviteHandleEditorProps {
  value: string;
  issue: string;
  canSave: boolean;
  saving: boolean;
  onChange: (value: string) => void;
  onSave: () => void;
  onCancel: () => void;
}

export function InviteHandleEditor({
  value,
  issue,
  canSave,
  saving,
  onChange,
  onSave,
  onCancel,
}: InviteHandleEditorProps) {
  const t = useTranslations('groups.invite');
  const hintId = useId();

  return (
    <>
      <div className="flex items-stretch gap-1.5">
        <div className="relative min-w-0 flex-1">
          <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 font-sans-display text-[13px] text-kallo-text-muted">
            …/invite/
          </span>
          <Input
            value={value}
            onChange={(event) => onChange(event.target.value)}
            onKeyDown={(event) => {
              if (isComposingKey(event.nativeEvent)) return;
              if (event.key === 'Enter') {
                event.preventDefault();
                onSave();
              }
              if (event.key === 'Escape') onCancel();
            }}
            aria-label={t('editTitle')}
            aria-invalid={Boolean(issue)}
            aria-describedby={hintId}
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            maxLength={20}
            className="h-11 border-kallo-border bg-card pl-[70px] font-sans-display text-[13px] text-kallo-text"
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
        {issue || t('editHint')}
      </p>
    </>
  );
}
