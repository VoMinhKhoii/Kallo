'use client';

import { useCallback, useRef, useState } from 'react';
import { useStreamAnalysis } from '@/hooks/meals/analysis/use-stream-analysis';
import { useStreamingScroll } from '@/hooks/meals/analysis/use-streaming-scroll';
import { useStreamingTerminalEffects } from '@/hooks/meals/analysis/use-streaming-terminal-effects';
import {
  useManualSave,
  useManualSubmit,
} from '@/hooks/meals/entry/use-manual-submit';
import { useMealPrefill } from '@/hooks/meals/entry/use-meal-prefill';
import { useClarifyHandlers } from '@/hooks/meals/feed/use-clarify-handlers';
import { useConfirmHandlers } from '@/hooks/meals/feed/use-confirm-handlers';
import { useFeedDay } from '@/hooks/meals/feed/use-feed-day';
import { useFeedInvalidation } from '@/hooks/meals/feed/use-feed-invalidation';
import { useFeedMessages } from '@/hooks/meals/feed/use-feed-messages';
import { useFeedSubmit } from '@/hooks/meals/feed/use-feed-submit';
import { useLoggingMode } from '@/hooks/meals/feed/use-logging-mode';
import { useMealCardActions } from '@/hooks/meals/feed/use-meal-card-actions';
import { useSettledOnce } from '@/hooks/meals/feed/use-settled-once';
import { useConfirmMeal } from '@/hooks/meals/mutations/use-confirm-meal';
import { useDiscardPending } from '@/hooks/meals/mutations/use-discard-pending';
import { useMarkDayComplete } from '@/hooks/meals/mutations/use-mark-day-complete';
import { useSaveManualMeal } from '@/hooks/meals/mutations/use-save-manual-meal';
import { useRecentCheatOccasions } from '@/hooks/meals/queries/use-recent-cheat-occasions';
import { useRelogComposer } from '@/hooks/meals/relog/use-relog-composer';
import { useSubmitGuard } from '@/hooks/ui/use-submit-guard';
import type { CheatIntensity } from '@/lib/core/types/cheat';
import type { ChatMessage } from '@/lib/core/types/meal';
import type { MealInputHandle } from '@/lib/domain/logging/meal-input-handle';
import { retractExchange } from '@/lib/domain/logging/retract-exchange';
import type { LoggingProfile } from '@/lib/domain/logging/types';
import { isLikelyPartialDay } from '@/lib/domain/nutrition/pattern/completeness';
import type { AiConsentGate } from '@/lib/domain/privacy/consent-gate';

export function useFeedController(args: {
  selectedDate: string;
  today: string;
  profile: LoggingProfile;
  initialMeal: string | undefined;
  isDateNavigationPending: boolean;
  onInitialMealApplied: (() => void) | undefined;
  onPaymentRequired: (() => void) | undefined;
  aiConsent: AiConsentGate;
  initiallyHasEntries: boolean | undefined;
}) {
  const {
    selectedDate,
    today,
    profile,
    initialMeal,
    isDateNavigationPending,
    onInitialMealApplied,
    onPaymentRequired,
    aiConsent,
    initiallyHasEntries,
  } = args;

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const inputRef = useRef<MealInputHandle>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const stream = useStreamAnalysis({ aiConsent });
  const { guard } = useSubmitGuard();

  const { handleDeleteMeal, handleUpdateMeal, handleLogAgain, replaceOldMeal } =
    useMealCardActions({ userId: profile.userId, selectedDate });
  const { hiddenAnalysisIds, handleDiscardPending } = useDiscardPending({
    userId: profile.userId,
    selectedDate,
    setMessages,
  });
  const [streamingMsgId, setStreamingMsgId] = useState<string | null>(null);
  const [yesterdayPromptDismissed, setYesterdayPromptDismissed] =
    useState(false);

  const [loggingMode, setLoggingMode] = useLoggingMode();
  const [cheatIntensity, setCheatIntensity] =
    useState<CheatIntensity>('medium');
  const isCheat = loggingMode === 'cheat';
  const recentCheatOccasions = useRecentCheatOccasions(profile.userId, isCheat);

  const day = useFeedDay({ profile, selectedDate, isDateNavigationPending });

  const confirmMeal = useConfirmMeal(profile.userId);
  const saveManualMeal = useSaveManualMeal(profile.userId);

  const scrollToBottom = useCallback(() => {
    requestAnimationFrame(() => {
      if (scrollRef.current) {
        scrollRef.current.scrollTo({
          top: scrollRef.current.scrollHeight,
          behavior: 'smooth',
        });
      }
    });
  }, []);

  const lastAnalysisIdRef = useRef<string | null>(null);
  const lastErrorRef = useRef<string | null>(null);

  const confirmHandlers = useConfirmHandlers({
    stream,
    selectedDate,
    confirmMeal,
    replaceOldMeal,
    setMessages,
    setStreamingMsgId,
    lastAnalysisIdRef,
    lastErrorRef,
    scrollToBottom,
  });

  const clarifyHandlers = useClarifyHandlers({
    stream,
    selectedDate,
    cheatIntensity,
    setMessages,
    setStreamingMsgId,
    lastAnalysisIdRef,
    lastErrorRef,
  });

  const { handleSubmit } = useFeedSubmit({
    stream,
    selectedDate,
    inputRef,
    setMessages,
    setStreamingMsgId,
    scrollToBottom,
    guard,
    lastAnalysisIdRef,
    lastErrorRef,
    isCheat,
    cheatIntensity,
  });

  useMealPrefill({
    initialMeal,
    inputRef,
    onInitialMealApplied,
  });

  const handleManualSheetSave = useManualSave({
    saveManualMeal,
    selectedDate,
    scrollToBottom,
  });
  const handleManualSubmit = useManualSubmit({
    inputRef,
    save: handleManualSheetSave,
    isSaving: saveManualMeal.isPending,
  });

  const relog = useRelogComposer({
    userId: profile.userId,
    selectedDate,
    loggingMode,
    inputRef,
    scrollToBottom,
    setMessages,
    handleSubmit,
  });

  const { handleAnalysisComplete, handleBarcodeSuccess } = useFeedInvalidation({
    userId: profile.userId,
    selectedDate,
    messages,
    streamingMsgId,
  });

  const handlePaymentRequired = useCallback(
    (msgId: string) => {
      const { text } = retractExchange(messages, msgId);
      setMessages((prev) => retractExchange(prev, msgId).messages);
      if (text) inputRef.current?.setText(text, text.length);
      onPaymentRequired?.();
    },
    [messages, onPaymentRequired]
  );

  useStreamingTerminalEffects({
    stream,
    streamingMsgId,
    setStreamingMsgId,
    setMessages,
    scrollToBottom,
    lastAnalysisIdRef,
    lastErrorRef,
    onAnalysisComplete: handleAnalysisComplete,
    onPaymentRequired: handlePaymentRequired,
  });

  const { pendingMessages, displayMessages, unconfirmedMessages } =
    useFeedMessages({
      messages,
      selectedDate,
      streamingMsgId,
      stream,
      pendingConfirmations: day.pendingConfirmations,
      hiddenAnalysisIds,
    });

  useStreamingScroll({ stream, scrollToBottom });

  const handleCancel = useCallback(() => {
    stream.cancel();
    if (streamingMsgId) {
      setMessages((prev) => prev.filter((m) => m.id !== streamingMsgId));
    }
    setStreamingMsgId(null);
  }, [stream, streamingMsgId]);

  const hasPendingMessages = pendingMessages.length > 0;
  const hasStreamingMessages = displayMessages.some(
    (message) => message.role === 'assistant'
  );
  const hasPersistedMeals = day.persistedMeals.length > 0;
  const hasContent =
    hasPersistedMeals || hasPendingMessages || hasStreamingMessages;
  const expectEntries = day.isDayLoading
    ? (initiallyHasEntries ?? true)
    : hasContent;
  const isEmptyComposer =
    !expectEntries && !stream.isAnalyzing && !day.isDayError;

  const animateComposerLayout = useSettledOnce(day.isDayLoading);

  const isToday = selectedDate === today;
  const isPastDay = selectedDate < today;
  const markDayComplete = useMarkDayComplete(profile.userId, selectedDate);
  const showPartialDayNotice =
    isPastDay &&
    !day.isDayLoading &&
    !day.isDayError &&
    !day.incompleteTotals.calories &&
    hasPersistedMeals &&
    !hasPendingMessages &&
    !hasStreamingMessages &&
    isLikelyPartialDay(
      day.dailyTotals.calories,
      profile.calorieTarget,
      day.markedComplete
    );

  return {
    day,
    stream,
    inputRef,
    scrollRef,
    confirmMeal,
    unconfirmedMessages,
    ...confirmHandlers,
    ...clarifyHandlers,
    handleDeleteMeal,
    handleDiscardPending,
    handleUpdateMeal,
    handleLogAgain,
    handleSubmit,
    handleManualSubmit,
    handleManualSheetSave,
    relog,
    handleBarcodeSuccess,
    handleCancel,
    loggingMode,
    setLoggingMode,
    cheatIntensity,
    setCheatIntensity,
    isCheat,
    recentCheatOccasions,
    yesterdayPromptDismissed,
    setYesterdayPromptDismissed,
    hasContent,
    expectEntries,
    isEmptyComposer,
    animateComposerLayout,
    isToday,
    showPartialDayNotice,
    markDayComplete,
  };
}
