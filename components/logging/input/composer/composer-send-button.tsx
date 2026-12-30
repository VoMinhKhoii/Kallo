'use client';

import { ArrowUp, Square } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { cn } from '@/lib/core/ui/cn';
import { ComposerRoundButton } from './composer-round-button';

interface ComposerSendButtonProps {
  visible?: boolean;
  /** An analysis is in flight and cancellable — the send affordance becomes a
   *  stop button rather than a disabled send. */
  showStop: boolean;
  canSubmit: boolean;
  sendLabel?: string;
  onSubmit: () => void;
  onCancel?: () => void;
}

export function ComposerSendButton({
  visible = true,
  showStop,
  canSubmit,
  sendLabel,
  onSubmit,
  onCancel,
}: ComposerSendButtonProps) {
  const t = useTranslations('logging');
  const enabled = showStop || canSubmit;

  return (
    <ComposerRoundButton
      inert={!visible}
      onPointerDown={(event) => {
        if (!enabled) event.preventDefault();
      }}
      onClick={showStop ? onCancel : onSubmit}
      disabled={!enabled}
      className={cn(
        'absolute right-0',
        visible
          ? 'pointer-events-auto'
          : 'pointer-events-none scale-60 opacity-0',
        enabled
          ? 'bg-kallo-btn text-kallo-btn-ink enabled:hover:bg-kallo-btn-hover'
          : 'text-kallo-text-muted'
      )}
      aria-label={showStop ? t('stopAnalyzing') : (sendLabel ?? t('submit'))}
    >
      {showStop ? (
        <Square aria-hidden className="size-icon-small fill-current" />
      ) : (
        <ArrowUp aria-hidden className="size-icon-primary" />
      )}
    </ComposerRoundButton>
  );
}
