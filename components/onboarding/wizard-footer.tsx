'use client';

import { ArrowLeft, ArrowRight, Loader2, SkipForward } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { dialogShell } from '@/components/shared/dialog-shell/dialog-shell';
import { cn } from '@/lib/core/ui/cn';

export type WizardAction = 'next' | 'skip';

interface WizardFooterProps {
  isFirstStep: boolean;
  isLastStep: boolean;
  pendingAction: WizardAction | null;
  isNextDisabled: boolean;
  saveError: string | null;
  onBack: () => void;
  onSkip: () => void;
  onNext: () => void;
}

export function WizardFooter({
  isFirstStep,
  isLastStep,
  pendingAction,
  isNextDisabled,
  saveError,
  onBack,
  onSkip,
  onNext,
}: WizardFooterProps) {
  const t = useTranslations('common');
  const isLocked = pendingAction !== null;
  const isSkipPending = pendingAction === 'skip';
  const isNextPending = pendingAction === 'next';

  return (
    <div className="shrink-0 border-kallo-border/60 border-t bg-kallo-track/50 px-5 py-4 sm:px-6">
      {saveError && (
        <p
          id="wizard-save-error"
          role="alert"
          className={cn(dialogShell.error, 'mb-3')}
        >
          {saveError}
        </p>
      )}
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={onBack}
          disabled={isFirstStep || isLocked}
          className={`flex touch-manipulation items-center gap-2 font-medium text-[14px] transition-colors ${
            isFirstStep
              ? 'pointer-events-none opacity-0'
              : 'text-kallo-text-muted hover:text-kallo-text'
          }`}
        >
          <ArrowLeft className="size-icon-inline" />
          {t('back')}
        </button>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onSkip}
            disabled={isLocked}
            aria-busy={isSkipPending}
            className="flex touch-manipulation items-center gap-1.5 rounded-xl px-4 py-2.5 font-medium text-[14px] text-kallo-text-muted transition-colors hover:bg-kallo-border/50 hover:text-kallo-text disabled:opacity-50"
          >
            {t('skip')}
            {isSkipPending ? (
              <Loader2 className="size-icon-small animate-spin" />
            ) : (
              <SkipForward className="size-icon-small" />
            )}
          </button>
          <button
            type="button"
            onClick={onNext}
            disabled={isNextDisabled}
            aria-busy={isNextPending}
            aria-describedby={saveError ? 'wizard-save-error' : undefined}
            className="flex touch-manipulation items-center gap-2 rounded-xl bg-kallo-ink px-5 py-2.5 font-medium text-[14px] text-kallo-surface shadow-sm transition-all hover:bg-kallo-ink-hover disabled:opacity-50 [&>svg]:size-icon-inline"
          >
            {isNextPending && <Loader2 className="animate-spin" />}
            {isLastStep ? t('finish') : t('next')}
            <ArrowRight />
          </button>
        </div>
      </div>
    </div>
  );
}
