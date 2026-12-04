'use client';

import { useTranslations } from 'next-intl';
import type { Dispatch, SetStateAction } from 'react';
import { useCallback, useRef, useState } from 'react';
import { toast } from 'sonner';
import type { StagedEntriesApi } from '@/hooks/meals/relog/use-staged-entries';
import { stageRelogAnalysisAction } from '@/lib/actions/meals/relog/stage-relog-analysis';
import type { ChatMessage } from '@/lib/core/types/meal';
import { stripMentions } from '@/lib/domain/logging/relog/mentions';
import { capRawInput, type RelogRef } from '@/lib/domain/logging/relog/relog';

const selectionKey = (stageIds: readonly string[]) =>
  [...stageIds].sort().join('|');

export function useRelogSubmit(args: {
  staged: StagedEntriesApi;
  selectedDate: string;
  scrollToBottom: () => void;
  getText: () => string;
  setText: (text: string, caret?: number) => void;
  setMessages: Dispatch<SetStateAction<ChatMessage[]>>;
  handleSubmit: (override?: {
    message: string;
    refs?: RelogRef[];
    label?: string;
  }) => Promise<boolean>;
  enabled: boolean;
}) {
  const {
    staged,
    selectedDate,
    scrollToBottom,
    getText,
    setText,
    setMessages,
    handleSubmit,
    enabled,
  } = args;
  const t = useTranslations('logging.feedArea');
  const [isStagingRelog, setIsStagingRelog] = useState(false);

  const attemptIds = useRef(new Map<string, string>());
  const attemptIdFor = useCallback((stageIds: readonly string[]) => {
    const key = selectionKey(stageIds);
    const existing = attemptIds.current.get(key);
    if (existing) return existing;
    const minted = crypto.randomUUID();
    attemptIds.current.set(key, minted);
    return minted;
  }, []);
  const releaseAttemptId = useCallback((stageIds: readonly string[]) => {
    attemptIds.current.delete(selectionKey(stageIds));
  }, []);

  const handleNormalSubmit = useCallback(async () => {
    if (!enabled) {
      await handleSubmit();
      return;
    }

    if (staged.entries.length === 0) {
      await handleSubmit();
      return;
    }

    const refs: RelogRef[] = staged.entries.map((entry) => entry.ref);
    const freeText = stripMentions(getText(), staged.entries);

    if (freeText.length > 0) {
      const snapshot = getText();
      const pickedEntries = staged.entries;
      staged.consume('');
      const durablyStaged = await handleSubmit({
        message: freeText,
        refs,
        label: capRawInput(snapshot),
      });
      if (!durablyStaged) {
        setText(snapshot, snapshot.length);
        staged.restore(snapshot, pickedEntries);
      }
      return;
    }

    if (isStagingRelog) return;
    setIsStagingRelog(true);
    const stageIds = staged.entries.map((entry) => entry.stageId);
    const attemptId = attemptIdFor(stageIds);
    const displayText = capRawInput(getText().trim());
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
      const remaining = staged.consume(getText(), stageIds);
      releaseAttemptId(stageIds);
      setText(remaining, remaining.length);
      scrollToBottom();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : t('saveError'));
    } finally {
      setIsStagingRelog(false);
    }
  }, [
    enabled,
    staged,
    selectedDate,
    scrollToBottom,
    getText,
    setText,
    setMessages,
    handleSubmit,
    isStagingRelog,
    attemptIdFor,
    releaseAttemptId,
    t,
  ]);

  return handleNormalSubmit;
}
