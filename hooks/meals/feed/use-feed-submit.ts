'use client';

import type { RefObject } from 'react';
import { toast } from 'sonner';
import type { useStreamAnalysis } from '@/hooks/meals/analysis/use-stream-analysis';
import type { useSubmitGuard } from '@/hooks/ui/use-submit-guard';
import type { AnalyzeOutcome } from '@/lib/ai/streaming/client-state';
import type { CheatIntensity } from '@/lib/core/types/cheat';
import type { ChatMessage } from '@/lib/core/types/meal';
import { mealTextSchema } from '@/lib/core/validation/meal';
import type { RelogRef } from '@/lib/domain/logging/relog/relog';
import { retractExchange } from '@/lib/domain/logging/retract-exchange';

interface UseFeedSubmitParams {
  stream: Pick<ReturnType<typeof useStreamAnalysis>, 'analyze' | 'isAnalyzing'>;
  selectedDate: string;
  setMessages: React.Dispatch<React.SetStateAction<ChatMessage[]>>;
  setStreamingMsgId: (id: string | null) => void;
  scrollToBottom: () => void;
  guard: ReturnType<typeof useSubmitGuard>['guard'];
  lastAnalysisIdRef: RefObject<string | null>;
  lastErrorRef: RefObject<string | null>;
  isCheat?: boolean;
  cheatIntensity?: CheatIntensity;
  consentRefusal?: { onStart: () => void; onRefused: (draft: string) => void };
}

export function useFeedSubmit({
  stream,
  selectedDate,
  setMessages,
  setStreamingMsgId,
  scrollToBottom,
  guard,
  lastAnalysisIdRef,
  lastErrorRef,
  isCheat,
  cheatIntensity,
  consentRefusal,
}: UseFeedSubmitParams) {
  const handleSubmit = async (input: {
    message: string;
    refs?: RelogRef[];
    label?: string;
    onStart: () => void;
  }): Promise<AnalyzeOutcome | undefined> => {
    if (stream.isAnalyzing) return;
    const parsed = mealTextSchema.safeParse(input.message);
    if (!parsed.success) {
      toast.error(parsed.error.issues[0]?.message ?? 'Vui lòng nhập món ăn.');
      return;
    }
    const text = parsed.data;
    const { refs, label = text } = input;

    return guard(async () => {
      const assistantMsgId = crypto.randomUUID();
      const attemptId = crypto.randomUUID();

      const start = () => {
        consentRefusal?.onStart();
        setStreamingMsgId(assistantMsgId);
        lastAnalysisIdRef.current = null;
        lastErrorRef.current = null;

        const userMessage: ChatMessage = {
          id: crypto.randomUUID(),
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
        input.onStart();
        scrollToBottom();
      };

      const outcome = await stream.analyze(
        {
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
        },
        start
      );
      if (outcome === 'consentDeclined' || outcome === 'consentRefused') {
        setMessages((prev) => retractExchange(prev, assistantMsgId).messages);
      }
      if (outcome === 'consentRefused') consentRefusal?.onRefused(label);
      return outcome;
    });
  };

  return { handleSubmit };
}
