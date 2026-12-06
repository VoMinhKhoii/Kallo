'use client';

import type { RefObject } from 'react';
import { toast } from 'sonner';
import type { StreamAnalyzeInput } from '@/hooks/meals/analysis/use-stream-analysis';
import type {
  AnalyzeOutcome,
  StreamAnalysisState,
} from '@/lib/ai/streaming/client-state';
import type { CheatIntensity } from '@/lib/core/types/cheat';
import type { ChatMessage } from '@/lib/core/types/meal';
import { mealTextSchema } from '@/lib/core/validation/meal';
import type { MealInputHandle } from '@/lib/domain/logging/meal-input-handle';
import type { RelogRef } from '@/lib/domain/logging/relog/relog';

interface UseFeedSubmitParams {
  stream: StreamAnalysisState & {
    analyze: (input: StreamAnalyzeInput) => Promise<AnalyzeOutcome>;
    reset: () => void;
  };
  selectedDate: string;
  inputRef: RefObject<MealInputHandle | null>;
  setMessages: React.Dispatch<React.SetStateAction<ChatMessage[]>>;
  setStreamingMsgId: (id: string | null) => void;
  scrollToBottom: () => void;
  guard: (fn: () => Promise<void>) => Promise<void>;
  lastAnalysisIdRef: RefObject<string | null>;
  lastErrorRef: RefObject<string | null>;
  isCheat?: boolean;
  cheatIntensity?: CheatIntensity;
}

function generateId() {
  return `msg-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

export function useFeedSubmit({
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
}: UseFeedSubmitParams) {
  const handleSubmit = async (override?: {
    message: string;
    refs?: RelogRef[];
    label?: string;
  }): Promise<boolean> => {
    if (stream.isAnalyzing) return false;
    const parsed = mealTextSchema.safeParse(
      override ? override.message : inputRef.current?.getText()
    );
    if (!parsed.success) {
      toast.error(parsed.error.issues[0]?.message ?? 'Vui lòng nhập món ăn.');
      return false;
    }
    const text = parsed.data;
    const refs = override?.refs;
    const label = override?.label ?? text;

    let durablyStaged = false;
    await guard(async () => {
      const assistantMsgId = generateId();
      const attemptId = crypto.randomUUID();
      setStreamingMsgId(assistantMsgId);
      lastAnalysisIdRef.current = null;
      lastErrorRef.current = null;

      const userMessage: ChatMessage = {
        id: generateId(),
        role: 'user',
        content: label,
        loggedDate: selectedDate,
        timestamp: new Date(),
      };

      const streamingMessage: ChatMessage = {
        id: assistantMsgId,
        role: 'assistant',
        content: '',
        userInput: label,
        loggedDate: selectedDate,
        timestamp: new Date(),
        isStreaming: true,
        streamingPhase: 'waiting',
        attemptId,
      };

      setMessages((prev) => [...prev, userMessage, streamingMessage]);
      inputRef.current?.clear();
      scrollToBottom();

      const outcome = await stream.analyze({
        message: text,
        loggedDate: selectedDate,
        timezoneOffset: new Date().getTimezoneOffset(),
        attemptId,
        ...(refs && refs.length > 0 ? { refs, displayText: label } : {}),
        ...(isCheat
          ? {
              mode: 'cheat' as const,
              cheatIntensity: cheatIntensity ?? 'medium',
            }
          : {}),
      });
      durablyStaged = outcome === 'staged';
      if (outcome === 'consentDeclined') {
        setMessages((prev) =>
          prev.filter(
            (msg) => msg.id !== userMessage.id && msg.id !== assistantMsgId
          )
        );
        inputRef.current?.setText(label, label.length);
      }
    });
    return durablyStaged;
  };

  return { handleSubmit };
}
