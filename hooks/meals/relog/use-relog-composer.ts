'use client';

import {
  type Dispatch,
  type RefObject,
  type SetStateAction,
  useCallback,
} from 'react';
import { usePremiumGuard } from '@/components/billing/premium-guard-provider';
import type { useFeedSubmit } from '@/hooks/meals/feed/use-feed-submit';
import { useRelogCandidates } from '@/hooks/meals/relog/use-relog-candidates';
import { useRelogSubmit } from '@/hooks/meals/relog/use-relog-submit';
import { useSlashPicker } from '@/hooks/meals/relog/use-slash-picker';
import { useStagedEntries } from '@/hooks/meals/relog/use-staged-entries';
import type { ChatMessage } from '@/lib/core/types/meal';
import type { MealInputHandle } from '@/lib/domain/logging/meal-input-handle';
import type { MentionSegment } from '@/lib/domain/logging/relog/mentions';
import type {
  RelogCandidate,
  SlashToken,
} from '@/lib/domain/logging/relog/relog';
import type { InputMode } from '@/lib/domain/logging/types';

const NO_SEGMENTS: MentionSegment[] = [];

export function useRelogComposer(args: {
  userId: string;
  selectedDate: string;
  loggingMode: InputMode;
  inputRef: RefObject<MealInputHandle | null>;
  scrollToBottom: () => void;
  setMessages: Dispatch<SetStateAction<ChatMessage[]>>;
  handleSubmit: ReturnType<typeof useFeedSubmit>['handleSubmit'];
}) {
  const {
    selectedDate,
    loggingMode,
    inputRef,
    scrollToBottom,
    setMessages,
    handleSubmit,
  } = args;
  const enabled = loggingMode === 'normal';

  const staged = useStagedEntries(args.userId);

  const getTextarea = useCallback(
    () => inputRef.current?.getTextarea() ?? null,
    [inputRef]
  );
  const setText = useCallback(
    (text: string, caret?: number) => inputRef.current?.setText(text, caret),
    [inputRef]
  );

  const { locked, openPaywall } = usePremiumGuard();

  const onSelect = useCallback(
    (candidate: RelogCandidate, value: string, token: SlashToken) => {
      if (locked('relog')) {
        openPaywall();
        return null;
      }
      return staged.add(candidate, value, token);
    },
    [staged, locked, openPaywall]
  );

  const picker = useSlashPicker({ getTextarea, setText, onSelect, enabled });
  const candidates = useRelogCandidates(picker.query, picker.isOpen);
  picker.setOptions(candidates.options);

  const { syncFromTextarea: syncPicker } = picker;
  const { sync: syncMentions } = staged;
  const syncFromTextarea = useCallback(() => {
    const el = getTextarea();
    if (el) syncMentions(el.value);
    syncPicker();
  }, [getTextarea, syncMentions, syncPicker]);

  const removeStaged = useCallback(
    (stageId: string) => {
      const el = getTextarea();
      const next = staged.remove(stageId, el?.value ?? '');
      setText(next, next.length);
    },
    [getTextarea, setText, staged]
  );

  const { handleNormalSubmit, cancelSubmit } = useRelogSubmit({
    staged,
    selectedDate,
    scrollToBottom,
    getTextarea,
    setText,
    setMessages,
    handleSubmit,
    enabled,
  });

  return {
    relogPicker: { ...picker, syncFromTextarea },
    relogCandidates: candidates,
    relogStaged: { ...staged, remove: removeStaged },
    handleNormalSubmit,
    cancelSubmit,
    mentionSegments: enabled ? staged.segments : NO_SEGMENTS,
    isRelogEnabled: enabled,
    hasStagedRelog: enabled && staged.entries.length > 0,
  };
}
