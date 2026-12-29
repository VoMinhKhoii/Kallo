'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { toast } from 'sonner';
import { useKeyedAction } from '@/hooks/ui/use-async-action';
import { createShareReply } from '@/lib/domain/social/circle-client';
import {
  isFeedQuery,
  mapFeedEntries,
} from '@/lib/domain/social/feed/feed-cache';
import type { ShareReply } from '@/lib/domain/social/shares/replies';
import {
  isUnconfirmedReplyFailure,
  replyFits,
} from '@/lib/domain/social/shares/reply-draft';

interface ReplyDraft {
  body: string;
  replyId: string | null;
}

const EMPTY_DRAFT: ReplyDraft = { body: '', replyId: null };

function appendReply(
  entry: unknown,
  shareId: string,
  reply: ShareReply
): unknown {
  if (!entry || typeof entry !== 'object') return entry;
  const record = entry as Record<string, unknown>;
  const meal = record.meal;
  if (!meal || typeof meal !== 'object') return entry;
  if ((meal as Record<string, unknown>).shareId !== shareId) return entry;
  const replies = Array.isArray(record.replies)
    ? (record.replies as ShareReply[])
    : [];
  if (replies.some((existing) => existing.id === reply.id)) return entry;
  const repliesTotal =
    typeof record.repliesTotal === 'number'
      ? record.repliesTotal
      : replies.length;
  return {
    ...record,
    replies: [...replies, reply].slice(-12),
    repliesTotal: repliesTotal + 1,
  };
}

export function useCreateReply(shareId: string) {
  const t = useTranslations('groups.feed');
  const queryClient = useQueryClient();
  const { run, isLocked } = useKeyedAction<'send'>();
  const [draft, setDraft] = useState<ReplyDraft>(EMPTY_DRAFT);
  const [unconfirmedId, setUnconfirmedId] = useState<string | null>(null);

  const mutation = useMutation({
    mutationFn: (input: { shareId: string; replyId: string; body: string }) =>
      createShareReply(input),
    onSuccess: (reply, input) => {
      queryClient.setQueriesData(
        {
          predicate: (query: { queryKey: readonly unknown[] }) =>
            isFeedQuery(query.queryKey),
        },
        (current) =>
          mapFeedEntries(current, (entry) =>
            appendReply(entry, input.shareId, reply)
          )
      );
    },
  });

  const setBody = (body: string) =>
    setDraft((current) =>
      current.body === body ? current : { body, replyId: null }
    );

  const send = async () => {
    if (!replyFits(draft.body)) return false;
    let sent = false;
    await run('send', async () => {
      const replyId = draft.replyId ?? crypto.randomUUID();
      const attempt = draft.replyId ? draft : { body: draft.body, replyId };
      setDraft((current) => (current === draft ? attempt : current));
      try {
        await mutation.mutateAsync({
          shareId,
          replyId,
          body: attempt.body.trim(),
        });
        sent = true;
        setDraft((current) => (current === attempt ? EMPTY_DRAFT : current));
        setUnconfirmedId((current) => (current === replyId ? null : current));
      } catch (error) {
        toast.error(t('replyError'));
        setUnconfirmedId(isUnconfirmedReplyFailure(error) ? replyId : null);
      }
    });
    return sent;
  };

  return {
    body: draft.body,
    setBody,
    send,
    pending: isLocked,
    unconfirmed: unconfirmedId !== null && draft.replyId === unconfirmedId,
  };
}
