'use client';

import { useTranslations } from 'next-intl';
import {
  type Dispatch,
  type MutableRefObject,
  type SetStateAction,
  useCallback,
  useRef,
  useState,
} from 'react';
import { toast } from 'sonner';
import type { useStreamAnalysis } from '@/hooks/meals/analysis/use-stream-analysis';
import type { useConfirmMeal } from '@/hooks/meals/mutations/use-confirm-meal';
import { stageCheatRepeatAction } from '@/lib/actions/meals/cheat/occasions';
import type { RecentCheatOccasion } from '@/lib/actions/meals/types';
import type { CheatSliderLevels } from '@/lib/core/types/cheat';
import type {
  ChatMessage,
  MacroBreakdown,
  MealQuantityEdit,
} from '@/lib/core/types/meal';
import { MEAL_TEXT_MAX_LENGTH } from '@/lib/core/validation/meal';

const emptyMacros: MacroBreakdown = {
  calories: 0,
  protein: 0,
  carbs: 0,
  fat: 0,
};

export function useConfirmHandlers(args: {
  stream: ReturnType<typeof useStreamAnalysis>;
  selectedDate: string;
  confirmMeal: ReturnType<typeof useConfirmMeal>;
  replaceOldMeal: (mealId: string) => Promise<void>;
  setMessages: Dispatch<SetStateAction<ChatMessage[]>>;
  setStreamingMsgId: Dispatch<SetStateAction<string | null>>;
  lastAnalysisIdRef: MutableRefObject<string | null>;
  lastErrorRef: MutableRefObject<string | null>;
  scrollToBottom: () => void;
}) {
  const {
    stream,
    selectedDate,
    confirmMeal,
    replaceOldMeal,
    setMessages,
    setStreamingMsgId,
    lastAnalysisIdRef,
    lastErrorRef,
    scrollToBottom,
  } = args;
  const t = useTranslations('logging.feedArea');

  const [isStagingRepeat, setIsStagingRepeat] = useState(false);

  const replacedMealByMsgIdRef = useRef<Map<string, string>>(new Map());

  const handleRefineMeal = useCallback(
    async (
      meal: { id: string; rawInput: string; loggedAt: string },
      correction: string
    ) => {
      if (stream.isAnalyzing) return;
      const baseBudget = MEAL_TEXT_MAX_LENGTH - correction.length - 3;
      const base =
        meal.rawInput.length > baseBudget
          ? meal.rawInput.slice(0, Math.max(baseBudget, 0)).trimEnd()
          : meal.rawInput;
      const combined = `${base} (${correction})`;
      const assistantMsgId = crypto.randomUUID();
      const attemptId = crypto.randomUUID();
      replacedMealByMsgIdRef.current.set(assistantMsgId, meal.id);
      setStreamingMsgId(assistantMsgId);
      lastAnalysisIdRef.current = null;
      lastErrorRef.current = null;

      setMessages((prev) => [
        ...prev,
        {
          id: assistantMsgId,
          role: 'assistant',
          content: '',
          userInput: combined,
          loggedDate: selectedDate,
          timestamp: new Date(),
          isStreaming: true,
          streamingPhase: 'waiting',
          attemptId,
        },
      ]);
      scrollToBottom();

      const outcome = await stream.analyze({
        message: combined,
        loggedDate: selectedDate,
        timezoneOffset: new Date().getTimezoneOffset(),
        attemptId,
        inheritLoggedAt: meal.loggedAt,
      });
      if (outcome === 'consentDeclined') {
        replacedMealByMsgIdRef.current.delete(assistantMsgId);
        setMessages((prev) => prev.filter((m) => m.id !== assistantMsgId));
      }
    },
    [
      stream,
      selectedDate,
      scrollToBottom,
      setMessages,
      setStreamingMsgId,
      lastAnalysisIdRef,
      lastErrorRef,
    ]
  );

  const handleConfirmMeal = (
    message: ChatMessage,
    edits: MealQuantityEdit[]
  ) => {
    if (!message.parsedMeal || !message.analysisId) return;
    setMessages((prev) =>
      prev.filter(
        (m) => m.id !== message.id && m.analysisId !== message.analysisId
      )
    );
    const mealId = crypto.randomUUID();
    const replacedMealId = replacedMealByMsgIdRef.current.get(message.id);
    confirmMeal.mutate(
      {
        analysisId: message.analysisId,
        mealId,
        originDate: selectedDate,
        parsedMeal: message.parsedMeal,
        rawInput: message.userInput ?? message.content,
        loggedAt: message.timestamp.toISOString(),
        edits: edits.length > 0 ? edits : undefined,
      },
      {
        onSuccess: () => {
          toast.success(t('savedMeal'));
          if (replacedMealId) {
            replacedMealByMsgIdRef.current.delete(message.id);
            void replaceOldMeal(replacedMealId);
          }
        },
      }
    );
  };

  const handleConfirmCheatMeal = (
    message: ChatMessage,
    levels: CheatSliderLevels
  ) => {
    if (!message.analysisId || !message.cheatSpec) return;
    setMessages((prev) =>
      prev.filter(
        (m) => m.id !== message.id && m.analysisId !== message.analysisId
      )
    );
    const mealId = crypto.randomUUID();
    confirmMeal.mutate(
      {
        analysisId: message.analysisId,
        mealId,
        originDate: selectedDate,
        parsedMeal: { mealName: '', items: [], totalMacros: emptyMacros },
        rawInput: message.userInput ?? message.content,
        loggedAt: message.timestamp.toISOString(),
        levels,
        cheat: { spec: message.cheatSpec, levels },
      },
      {
        onSuccess: () => {
          toast.success(t('savedMeal'));
        },
      }
    );
  };

  const handleRepeatCheat = async (occasion: RecentCheatOccasion) => {
    if (isStagingRepeat || stream.isAnalyzing) return;
    setIsStagingRepeat(true);
    try {
      const staged = await stageCheatRepeatAction({
        sourceMealId: occasion.mealId,
        loggedDate: selectedDate,
        timezoneOffset: new Date().getTimezoneOffset(),
      });
      setMessages((prev) => [
        ...prev,
        {
          id: crypto.randomUUID(),
          role: 'assistant',
          content: '',
          cheatSpec: staged.spec,
          userInput: staged.rawInput,
          timestamp: new Date(staged.loggedAt),
          loggedDate: selectedDate,
          analysisId: staged.analysisId,
        },
      ]);
      scrollToBottom();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : t('repeatError'));
    } finally {
      setIsStagingRepeat(false);
    }
  };

  return {
    isStagingRepeat,
    handleRefineMeal,
    handleConfirmMeal,
    handleConfirmCheatMeal,
    handleRepeatCheat,
  };
}
