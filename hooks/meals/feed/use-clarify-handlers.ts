'use client';

import type { Dispatch, MutableRefObject, SetStateAction } from 'react';
import type { useStreamAnalysis } from '@/hooks/meals/analysis/use-stream-analysis';
import type { AnalyzeOutcome } from '@/lib/ai/streaming/client-state';
import type { CheatIntensity } from '@/lib/core/types/cheat';
import type { ChatMessage } from '@/lib/core/types/meal';

export function useClarifyHandlers(args: {
  stream: ReturnType<typeof useStreamAnalysis>;
  selectedDate: string;
  cheatIntensity: CheatIntensity;
  setMessages: Dispatch<SetStateAction<ChatMessage[]>>;
  setStreamingMsgId: Dispatch<SetStateAction<string | null>>;
  lastAnalysisIdRef: MutableRefObject<string | null>;
  lastErrorRef: MutableRefObject<string | null>;
  startSubmission: (text: string) => (outcome: AnalyzeOutcome) => void;
}) {
  const {
    stream,
    selectedDate,
    cheatIntensity,
    setMessages,
    setStreamingMsgId,
    lastAnalysisIdRef,
    lastErrorRef,
    startSubmission,
  } = args;

  const handleCheatClarify = async (message: ChatMessage, answer: string) => {
    if (stream.isAnalyzing) return;
    const text = message.userInput ?? message.content;
    const finish = startSubmission(text);
    setStreamingMsgId(message.id);
    lastAnalysisIdRef.current = null;
    lastErrorRef.current = null;
    const waiting: ChatMessage = {
      ...message,
      cheatSpec: undefined,
      isStreaming: true,
      streamingPhase: 'waiting',
    };
    setMessages((prev) =>
      prev.some((m) => m.id === message.id)
        ? prev.map((m) => (m.id === message.id ? waiting : m))
        : [...prev, waiting]
    );
    const outcome = await stream.analyze({
      message: text,
      loggedDate: selectedDate,
      timezoneOffset: new Date().getTimezoneOffset(),
      mode: 'cheat',
      cheatIntensity,
      clarifyAnswer: answer,
      attemptId: message.attemptId,
    });
    finish(outcome);
    if (outcome === 'consentDeclined' || outcome === 'consentRefused') {
      setMessages((prev) =>
        prev.map((m) => (m.id === message.id ? message : m))
      );
    }
  };

  return { handleCheatClarify };
}
