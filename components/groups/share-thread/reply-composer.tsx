'use client';

import { ArrowUpFilled } from '@kallo/icons';
import { Loader2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useId, useLayoutEffect, useRef } from 'react';
import { labelFor } from '@/components/groups/invite/profile-identity';
import { ReplyFieldNotes } from '@/components/groups/share-thread/reply-field-notes';
import { ProfileAvatar } from '@/components/shared/profile-avatar';
import { useMyProfile } from '@/hooks/profile/use-profile';
import { useCreateReply } from '@/hooks/social/responses/use-create-reply';
import { cn } from '@/lib/core/ui/cn';
import { isComposingKey } from '@/lib/core/ui/input-composition';
import {
  REPLY_COUNTER_FROM,
  REPLY_MAX_LENGTH,
  replyFits,
  replyLength,
} from '@/lib/domain/social/shares/reply-draft';

const FIELD_TEXT =
  'col-start-1 row-start-1 whitespace-pre-wrap break-words font-sans-display text-[0.9375rem] leading-5 pointer-coarse:text-base';

function enterInsertsNewline() {
  return window.matchMedia?.('(pointer: coarse)').matches ?? false;
}

export function ReplyComposer({
  shareId,
  authorName,
}: {
  shareId: string;
  authorName?: string;
}) {
  const t = useTranslations('groups.feed');
  const { data: profile } = useMyProfile();
  const reply = useCreateReply(shareId);
  const fieldRef = useRef<HTMLTextAreaElement>(null);
  useLayoutEffect(() => {
    const field = fieldRef.current;
    const form = field?.form;
    if (!field || !form || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(() => {
      if (document.activeElement !== field) return;
      if (field.selectionStart === field.value.length) {
        field.scrollTop = field.scrollHeight;
      }
      form.scrollIntoView({ block: 'nearest' });
    });
    observer.observe(field);
    observer.observe(form);
    return () => observer.disconnect();
  }, []);
  const unconfirmedId = useId();
  const counterId = useId();

  const myLabel = profile ? labelFor(profile) : t('you');
  const length = replyLength(reply.body);
  const hasDraft = length > 0;
  const over = length > REPLY_MAX_LENGTH;
  const canSend = replyFits(reply.body) && !reply.pending;
  const placeholder = authorName
    ? t('replyTo', { name: authorName })
    : t('replyPlaceholder');

  const submit = async () => {
    if (!canSend) return;
    await reply.send();
    fieldRef.current?.focus();
  };

  const onKeyDown = (event: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key !== 'Enter' || event.shiftKey) return;
    if (isComposingKey(event.nativeEvent) || enterInsertsNewline()) return;
    event.preventDefault();
    void submit();
  };

  return (
    <form
      className="flex w-full scroll-my-2 flex-col"
      onSubmit={(event) => {
        event.preventDefault();
        void submit();
      }}
    >
      <div className="flex w-full items-end">
        <div
          className="flex min-w-0 flex-1 items-start gap-2 rounded-[22px] border border-kallo-border bg-kallo-surface py-[7px] pr-3 pl-[7px] transition-colors focus-within:border-kallo-text"
          data-testid="reply-pill"
        >
          <ProfileAvatar
            avatarUrl={profile?.avatarUrl ?? null}
            className="size-7 shrink-0"
            label={myLabel}
          />
          <div className="grid min-w-0 flex-1 pt-[3px] pb-[5px]">
            <div
              aria-hidden="true"
              className={cn(FIELD_TEXT, 'invisible max-h-20 overflow-hidden')}
            >
              {`${reply.body || placeholder} `}
            </div>
            <textarea
              aria-describedby={
                length >= REPLY_COUNTER_FROM
                  ? `${counterId} ${unconfirmedId}`
                  : unconfirmedId
              }
              aria-invalid={over || undefined}
              className={cn(
                FIELD_TEXT,
                'h-full w-full resize-none overflow-y-auto border-none bg-transparent text-kallo-text placeholder:text-kallo-text-muted focus:outline-none'
              )}
              onChange={(event) => reply.setBody(event.target.value)}
              onFocus={(event) =>
                event.currentTarget.form?.scrollIntoView?.({ block: 'nearest' })
              }
              onKeyDown={onKeyDown}
              placeholder={placeholder}
              ref={fieldRef}
              rows={1}
              value={reply.body}
            />
          </div>
        </div>
        <span
          aria-hidden={!hasDraft}
          className={cn(
            'flex shrink-0 justify-end overflow-hidden transition-all duration-300 ease-out',
            hasDraft
              ? 'ml-2 w-11 scale-100 opacity-100'
              : 'pointer-events-none ml-0 w-0 scale-85 opacity-0'
          )}
        >
          <button
            aria-busy={reply.pending || undefined}
            aria-label={t('send')}
            className={cn(
              'flex size-11 shrink-0 items-center justify-center rounded-full bg-kallo-btn text-kallo-btn-ink transition-colors hover:bg-kallo-btn-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-kallo-accent/30 active:scale-95 disabled:opacity-50',
              reply.pending && 'disabled:opacity-100'
            )}
            disabled={!canSend}
            onMouseDown={(event) => {
              if (document.activeElement === fieldRef.current) {
                event.preventDefault();
              }
            }}
            type="submit"
          >
            {reply.pending ? (
              <Loader2 className="size-icon-primary animate-spin" />
            ) : (
              <ArrowUpFilled className="size-icon-primary" />
            )}
          </button>
        </span>
      </div>
      <ReplyFieldNotes
        counterId={counterId}
        length={length}
        unconfirmed={reply.unconfirmed}
        unconfirmedId={unconfirmedId}
      />
    </form>
  );
}
