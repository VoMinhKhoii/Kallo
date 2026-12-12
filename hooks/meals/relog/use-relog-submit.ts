'use client';

import { useTranslations } from 'next-intl';
import type { Dispatch, SetStateAction } from 'react';
import { useLayoutEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import type { useFeedSubmit } from '@/hooks/meals/feed/use-feed-submit';
import type { StagedEntriesApi } from '@/hooks/meals/relog/use-staged-entries';
import { stageRelogAnalysisAction } from '@/lib/actions/meals/relog/stage-relog-analysis';
import type { ChatMessage } from '@/lib/core/types/meal';
import {
  type RelogMention,
  stripMentions,
} from '@/lib/domain/logging/relog/mentions';
import { capRawInput } from '@/lib/domain/logging/relog/relog';

const selectionKey = (stageIds: readonly string[]) =>
  [...stageIds].sort().join('|');

interface Submission {
  date: string;
  textarea: HTMLTextAreaElement;
  text: string;
  picks: RelogMention[];
  phase: 'analyzing' | 'cancelled' | 'retry';
}

export function useRelogSubmit(args: {
  staged: StagedEntriesApi;
  selectedDate: string;
  scrollToBottom: () => void;
  getTextarea: () => HTMLTextAreaElement | null;
  setText: (text: string, caret?: number) => void;
  setMessages: Dispatch<SetStateAction<ChatMessage[]>>;
  handleSubmit: ReturnType<typeof useFeedSubmit>['handleSubmit'];
  enabled: boolean;
}) {
  const {
    staged,
    selectedDate,
    scrollToBottom,
    getTextarea,
    setText,
    setMessages,
    handleSubmit,
    enabled,
  } = args;
  const t = useTranslations('logging.feedArea');
  const [isStagingRelog, setIsStagingRelog] = useState(false);
  const [submission, setSubmission] = useState<Submission | null>(null);

  const cancelSubmit = () => {
    setSubmission((draft) =>
      draft?.phase === 'analyzing' ? { ...draft, phase: 'cancelled' } : draft
    );
  };

  const restorePicks = staged.restore;
  useLayoutEffect(() => {
    if (
      !submission ||
      submission.phase === 'analyzing' ||
      submission.date !== selectedDate
    )
      return;
    const { textarea, text, picks } = submission;
    if (getTextarea() !== textarea || textarea.value) {
      setSubmission(null);
      return;
    }
    setText(text, text.length);
    if (picks.length) restorePicks(text, picks);
    if (submission.phase === 'retry') {
      setSubmission(null);
      return;
    }
    return () => {
      if (getTextarea() !== textarea) return;
      if (textarea.value !== text) {
        setSubmission((current) => (current === submission ? null : current));
        return;
      }
      setText('');
      if (picks.length) restorePicks('', []);
    };
  }, [submission, selectedDate, getTextarea, setText, restorePicks]);

  const attemptIds = useRef(new Map<string, string>());

  const handleNormalSubmit = async () => {
    const textarea = getTextarea();
    if (!textarea) return;
    const text = textarea.value;
    const picks = enabled ? staged.entries : [];
    const refs = picks.map((entry) => entry.ref);
    const freeText = stripMentions(text, picks);

    if (!picks.length || freeText) {
      const draft: Submission = {
        date: selectedDate,
        textarea,
        text,
        picks,
        phase: 'analyzing',
      };
      const outcome = await handleSubmit({
        message: freeText,
        ...(picks.length ? { refs, label: capRawInput(text) } : {}),
        onStart: () => {
          setSubmission(draft);
          setText('');
          if (picks.length) staged.consume('');
        },
      });
      setSubmission((current) => {
        if (current !== draft) return current;
        if (
          outcome === 'consentDeclined' ||
          outcome === 'paymentRequired' ||
          (picks.length && outcome !== 'staged')
        )
          return { ...draft, phase: 'retry' };
        return null;
      });
      return;
    }

    if (isStagingRelog) return;
    setIsStagingRelog(true);
    const stageIds = picks.map((entry) => entry.stageId);
    const key = selectionKey(stageIds);
    const attemptId = attemptIds.current.get(key) ?? crypto.randomUUID();
    attemptIds.current.set(key, attemptId);
    const displayText = capRawInput(text.trim());
    try {
      const result = await stageRelogAnalysisAction({
        items: refs,
        loggedDate: selectedDate,
        timezoneOffset: new Date().getTimezoneOffset(),
        attemptId,
        ...(displayText.length > 0 ? { displayText } : {}),
      });
      setMessages((prev) => [
        ...prev,
        {
          id: crypto.randomUUID(),
          role: 'assistant',
          content: '',
          parsedMeal: result.parsedMeal,
          userInput: result.rawInput,
          timestamp: new Date(result.loggedAt),
          loggedDate: selectedDate,
          analysisId: result.analysisId,
          attemptId,
        },
      ]);
      const remaining = staged.consume(textarea.value, stageIds);
      attemptIds.current.delete(key);
      setText(remaining, remaining.length);
      scrollToBottom();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : t('saveError'));
    } finally {
      setIsStagingRelog(false);
    }
  };

  return { handleNormalSubmit, cancelSubmit };
}
