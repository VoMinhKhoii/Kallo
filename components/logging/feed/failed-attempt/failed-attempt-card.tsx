'use client';

import { motion } from 'motion/react';
import { useTranslations } from 'next-intl';
import { TurnHeader } from '@/components/logging/feed/turn/turn-header';
import { useFailureExplanation } from '@/hooks/meals/analysis/use-failed-attempt-retry';
import { useRegional } from '@/hooks/regional/use-regional';
import { formatTime } from '@/lib/core/regional/regional';
import type { ChatMessage } from '@/lib/core/types/meal';
import { cn } from '@/lib/core/ui/cn';

interface FailedAttemptCardProps {
  message: ChatMessage;
  canRetry: boolean;
  busy: boolean;
  onRetry: () => void;
  onDiscard: () => void;
}

const actionClass =
  'min-h-11 min-w-0 cursor-pointer rounded-md px-2 font-medium text-sm outline-none transition-colors hover:bg-kallo-text/5 focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:cursor-default disabled:opacity-50';

export function FailedAttemptCard({
  message,
  canRetry,
  busy,
  onRetry,
  onDiscard,
}: FailedAttemptCardProps) {
  const regional = useRegional();
  const t = useTranslations('logging');
  const explain = useFailureExplanation();

  return (
    <motion.article
      initial={false}
      exit={{ opacity: 0 }}
      className="relative lg:pointer-fine:last:mb-20"
    >
      <TurnHeader timeLabel={formatTime(regional, message.timestamp)} />
      <div className="rounded-[22px] bg-card px-4 pt-3 pb-1 [overflow-wrap:anywhere]">
        {message.userInput && (
          <p className="font-sans-display text-base text-kallo-text leading-[1.45]">
            {message.userInput}
          </p>
        )}
        <p
          role="status"
          aria-live="polite"
          className="mt-1 font-sans-display text-kallo-error text-sm"
        >
          {explain(message.failure)}
        </p>
        <div
          className={cn(
            'mt-1 grid items-center',
            canRetry ? 'grid-cols-[1fr_auto_1fr]' : 'grid-cols-1'
          )}
        >
          {canRetry && (
            <>
              <button
                type="button"
                disabled={busy}
                onClick={onRetry}
                className={cn(actionClass, 'text-kallo-text')}
              >
                {t('failedAttempt.tryAgain')}
              </button>
              <span aria-hidden className="h-4 w-px bg-kallo-border/60" />
            </>
          )}
          <button
            type="button"
            onClick={onDiscard}
            className={cn(actionClass, 'text-kallo-text')}
          >
            {t('discard')}
          </button>
        </div>
      </div>
    </motion.article>
  );
}
