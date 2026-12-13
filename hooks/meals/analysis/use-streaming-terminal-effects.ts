'use client';

import type { RefObject } from 'react';
import { useEffect } from 'react';
import { toast } from 'sonner';
import type { StreamAnalysisState } from '@/lib/ai/streaming/client-state';
import type { ChatMessage } from '@/lib/core/types/meal';
import { retractExchange } from '@/lib/domain/logging/retract-exchange';

interface UseStreamingTerminalEffectsParams {
  stream: StreamAnalysisState & { reset: () => void };
  streamingMsgId: string | null;
  setStreamingMsgId: (id: string | null) => void;
  setMessages: React.Dispatch<React.SetStateAction<ChatMessage[]>>;
  scrollToBottom: () => void;
  lastAnalysisIdRef: RefObject<string | null>;
  lastErrorRef: RefObject<string | null>;
  onAnalysisComplete?: (analysisId: string) => void;
  onPaymentRequired?: (msgId: string) => void;
}

type Terminal = {
  kind: 'meal' | 'cheat' | 'cheat-clarify' | 'error';
  msgId: string;
  analysisId?: string;
  error?: string;
  patch: Partial<ChatMessage>;
};

function deriveTerminal(
  s: Pick<
    StreamAnalysisState,
    'status' | 'result' | 'cheatSpec' | 'analysisId' | 'loggedAt' | 'error'
  >,
  streamingMsgId: string | null,
  lastAnalysisId: string | null,
  lastError: string | null
): Terminal | null {
  if (!streamingMsgId) return null;

  if (s.status === 'error') {
    if (!s.error || lastError === s.error) return null;
    return {
      kind: 'error',
      msgId: streamingMsgId,
      error: s.error,
      patch: {
        isStreaming: false,
        streamingPhase: undefined,
        streamingItems: undefined,
        streamingCompletedItems: undefined,
        parsedMeal: undefined,
        content: s.error,
      },
    };
  }

  if (s.status !== 'done') return null;

  const isCheatClarify =
    s.cheatSpec?.clarifyingQuestion != null && !s.analysisId;
  const hasPayload = Boolean(s.result) || Boolean(s.cheatSpec);
  if (!hasPayload) return null;
  if (!s.analysisId && !isCheatClarify) return null;
  if (s.analysisId != null && lastAnalysisId === s.analysisId) return null;

  const patch: Partial<ChatMessage> = {
    isStreaming: false,
    streamingPhase: 'done',
    streamingItems: undefined,
    streamingCompletedItems: undefined,
    parsedMeal: s.result ?? undefined,
    cheatSpec: s.cheatSpec ?? undefined,
    analysisId: s.analysisId ?? undefined,
    ...(s.loggedAt ? { timestamp: new Date(s.loggedAt) } : {}),
  };

  if (isCheatClarify) {
    return { kind: 'cheat-clarify', msgId: streamingMsgId, patch };
  }
  return {
    kind: s.result ? 'meal' : 'cheat',
    msgId: streamingMsgId,
    analysisId: s.analysisId ?? undefined,
    patch,
  };
}

export function useStreamingTerminalEffects({
  stream,
  streamingMsgId,
  setStreamingMsgId,
  setMessages,
  scrollToBottom,
  lastAnalysisIdRef,
  lastErrorRef,
  onAnalysisComplete,
  onPaymentRequired,
}: UseStreamingTerminalEffectsParams) {
  const { status, result, cheatSpec, analysisId, loggedAt, error, reset } =
    stream;

  useEffect(() => {
    const terminal = deriveTerminal(
      { status, result, cheatSpec, analysisId, loggedAt, error },
      streamingMsgId,
      lastAnalysisIdRef.current,
      lastErrorRef.current
    );
    if (!terminal) return;

    if (terminal.analysisId) lastAnalysisIdRef.current = terminal.analysisId;
    if (terminal.kind === 'error' && terminal.error) {
      lastErrorRef.current = terminal.error;
    }

    setStreamingMsgId(null);

    if (terminal.kind === 'error' && terminal.error) {
      toast.error(terminal.error);
    }

    setMessages((prev) =>
      prev.map((msg) =>
        msg.id === terminal.msgId ? { ...msg, ...terminal.patch } : msg
      )
    );

    if (terminal.analysisId) onAnalysisComplete?.(terminal.analysisId);

    reset();
    scrollToBottom();
  }, [
    status,
    result,
    cheatSpec,
    analysisId,
    loggedAt,
    error,
    reset,
    streamingMsgId,
    scrollToBottom,
    lastAnalysisIdRef,
    lastErrorRef,
    onAnalysisComplete,
    setStreamingMsgId,
    setMessages,
  ]);

  useEffect(() => {
    if (status === 'consentRequired') {
      setStreamingMsgId(null);
      reset();
      return;
    }
    if (status !== 'paymentRequired' || !streamingMsgId) return;

    const msgId = streamingMsgId;
    setStreamingMsgId(null);

    onPaymentRequired?.(msgId);
    setMessages((prev) => retractExchange(prev, msgId).messages);
    reset();
  }, [
    status,
    reset,
    streamingMsgId,
    onPaymentRequired,
    setStreamingMsgId,
    setMessages,
  ]);
}
