'use client';

import { useTranslations } from 'next-intl';
import { cn } from '@/lib/core/ui/cn';
import {
  REPLY_COUNTER_FROM,
  REPLY_MAX_LENGTH,
} from '@/lib/domain/social/shares/reply-draft';

export function ReplyFieldNotes({
  unconfirmedId,
  counterId,
  unconfirmed,
  length,
}: {
  unconfirmedId: string;
  counterId: string;
  unconfirmed: boolean;
  length: number;
}) {
  const t = useTranslations('groups.feed');
  const showCounter = length >= REPLY_COUNTER_FROM;
  const over = length > REPLY_MAX_LENGTH;

  return (
    <div
      className={cn(
        'pl-11 font-medium text-detail leading-[1.4]',
        (unconfirmed || showCounter) && 'pt-1.5'
      )}
    >
      {showCounter && (
        <p
          className={cn(
            'tabular-nums',
            over ? 'text-kallo-error' : 'text-kallo-text-muted'
          )}
          data-testid="reply-counter"
          id={counterId}
        >
          <span aria-hidden="true">
            {t('replyCount', { count: length, max: REPLY_MAX_LENGTH })}
          </span>
          <span className="sr-only">
            {t('replyCountLabel', { count: length, max: REPLY_MAX_LENGTH })}
          </span>
        </p>
      )}
      <p
        aria-live="polite"
        className={cn(
          'text-kallo-error',
          unconfirmed && showCounter && 'mt-0.5'
        )}
        id={unconfirmedId}
      >
        {unconfirmed ? t('replyUnconfirmed') : null}
      </p>
    </div>
  );
}
