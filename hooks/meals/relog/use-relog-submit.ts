'use client';

import { useTranslations } from 'next-intl';
import {
  type Dispatch,
  type RefObject,
  type SetStateAction,
  useLayoutEffect,
  useRef,
} from 'react';
import { toast } from 'sonner';
import type { useFeedSubmit } from '@/hooks/meals/feed/use-feed-submit';
import type { StagedEntriesApi } from '@/hooks/meals/relog/use-staged-entries';
import { stageRelogAnalysisAction } from '@/lib/actions/meals/relog/stage-relog-analysis';
import type { AnalyzeOutcome } from '@/lib/ai/streaming/client-state';
import type { ChatMessage } from '@/lib/core/types/meal';
import { readDraft, writeDraft } from '@/lib/domain/logging/meal-input-draft';
import type { MealInputHandle } from '@/lib/domain/logging/meal-input-handle';
import {
  readStagedMentions,
  writeStagedDraft,
} from '@/lib/domain/logging/relog/draft';
import {
  type RelogMention,
  reconcileMentions,
  stripMentions,
} from '@/lib/domain/logging/relog/mentions';
import { capRawInput } from '@/lib/domain/logging/relog/relog';

const selectionKey = (stageIds: readonly string[]) =>
  [...stageIds].sort().join('|');

interface Draft {
  text: string;
  picks: RelogMention[];
}

export function useRelogSubmit(args: {
  userId: string;
  closePicker: () => void;
  staged: StagedEntriesApi;
  selectedDate: string;
  scrollToBottom: () => void;
  inputRef: RefObject<MealInputHandle | null>;
  setMessages: Dispatch<SetStateAction<ChatMessage[]>>;
  handleSubmit: ReturnType<typeof useFeedSubmit>['handleSubmit'];
  enabled: boolean;
}) {
  const {
    userId,
    closePicker,
    staged,
    selectedDate,
    scrollToBottom,
    inputRef,
    setMessages,
    handleSubmit,
    enabled,
  } = args;
  const t = useTranslations('logging.feedArea');
  const isStagingRelog = useRef(false);
  const attemptIds = useRef(new Map<string, string>());
  const drafts = useRef(new Map<string, Draft>());
  const visible = useRef({ date: selectedDate, picks: staged.entries });
  const pending = useRef<(() => void) | null>(null);

  const keep = (date: string, draft: Draft) => {
    if (draft.text || draft.picks.length) drafts.current.set(date, draft);
    else drafts.current.delete(date);
    writeDraft(draft.text, userId, date);
    writeStagedDraft(draft.picks, userId, date);
  };

  const saved = (): Draft =>
    drafts.current.get(selectedDate) ?? {
      text: readDraft(userId, selectedDate),
      picks: readStagedMentions(userId, selectedDate),
    };

  const show = ({ text, picks }: Draft) => {
    closePicker();
    inputRef.current?.setText(text, text.length);
    staged.restore(text, picks);
  };

  useLayoutEffect(() => {
    const { date, picks } = visible.current;
    visible.current = { date: selectedDate, picks: staged.entries };
    if (date === selectedDate) return;
    const text = inputRef.current?.getText() ?? '';
    keep(date, { text, picks });
    show(saved());
    drafts.current.delete(selectedDate);
  });

  const updateDraft = (update: (draft: Draft) => Draft | undefined) => {
    const input = inputRef.current;
    if (!input) return;
    const live = visible.current.date === selectedDate;
    const next = update(
      live ? { text: input.getText(), picks: visible.current.picks } : saved()
    );
    if (!next) return;
    if (live) show(next);
    else keep(selectedDate, next);
  };

  const cancelSubmit = () => {
    pending.current?.();
    pending.current = null;
  };

  const placeNote = (note: string) => {
    cancelSubmit();
    let placed = false;
    updateDraft((current) => {
      if (current.text === note) {
        placed = true;
        return undefined;
      }
      if (current.text || (enabled && current.picks.length)) return undefined;
      placed = true;
      return { text: note, picks: current.picks };
    });
    return placed;
  };

  const startSubmission = (text: string, picks?: RelogMention[]) => {
    const restore = () =>
      updateDraft((current) =>
        current.text || (enabled && current.picks.length)
          ? undefined
          : { text, picks: enabled ? (picks ?? []) : current.picks }
      );
    pending.current = restore;
    if (picks) {
      inputRef.current?.setText('');
      if (picks.length) staged.restore('', []);
    }
    return (outcome: AnalyzeOutcome) => {
      if (pending.current !== restore) return;
      pending.current = null;
      if (
        outcome === 'paymentRequired' ||
        (picks &&
          (outcome === 'consentDeclined' ||
            outcome === 'consentRefused' ||
            (picks.length && outcome !== 'staged')))
      )
        restore();
    };
  };

  const handleNormalSubmit = async () => {
    const text = inputRef.current?.getText();
    if (text === undefined) return;
    const picks = enabled ? staged.entries : [];
    const refs = picks.map((entry) => entry.ref);
    const freeText = stripMentions(text, picks);

    if (!picks.length || freeText) {
      let finish: ReturnType<typeof startSubmission> | undefined;
      const outcome = await handleSubmit({
        message: freeText,
        label: picks.length ? capRawInput(text) : text,
        refs,
        onStart: () => {
          finish = startSubmission(text, picks);
        },
      });
      if (outcome) finish?.(outcome);
      return;
    }

    if (isStagingRelog.current) return;
    isStagingRelog.current = true;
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
      attemptIds.current.delete(key);
      updateDraft(({ text, picks }) => {
        const consumed = reconcileMentions(text, picks).filter((pick) =>
          stageIds.includes(pick.stageId)
        );
        if (!consumed.length) return;
        return {
          text: stripMentions(text, consumed),
          picks: picks.filter((pick) => !stageIds.includes(pick.stageId)),
        };
      });
      scrollToBottom();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : t('saveError'));
    } finally {
      isStagingRelog.current = false;
    }
  };

  return { handleNormalSubmit, cancelSubmit, startSubmission, placeNote };
}
