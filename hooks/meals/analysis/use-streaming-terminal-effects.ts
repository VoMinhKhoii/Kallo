'use client';

import type { RefObject } from 'react';
import { useEffect } from 'react';
import type { StreamAnalysisState } from '@/lib/ai/streaming/client-state';
import type { AnalysisFailure, ChatMessage } from '@/lib/core/types/meal';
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
  onFailed?: (msgId: string, failure: AnalysisFailure) => void;
  restoreRetry?: (msgId: string) => boolean;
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
    | 'status'
    | 'result'
    | 'cheatSpec'
    | 'analysisId'
    | 'loggedAt'
    | 'error'
    | 'retryable'
    | 'reason'
    | 'dailyLimit'
  >,
  streamingMsgId: string | null,
  lastAnalysisId: string | null
): Terminal | null {
  if (!streamingMsgId) return null;

  if (s.status === 'error') {
    const failure: AnalysisFailure = s.dailyLimit
      ? { retryable: false, dailyLimit: true }
      : { retryable: s.retryable, ...(s.reason ? { reason: s.reason } : {}) };
    return {
      kind: 'error',
      msgId: streamingMsgId,
      error: s.error ?? undefined,
      patch: {
        isStreaming: false,
        streamingPhase: undefined,
        streamingItems: undefined,
        streamingCompletedItems: undefined,
        parsedMeal: undefined,
        failure,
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
  onFailed,
  restoreRetry,
}: UseStreamingTerminalEffectsParams) {
  const {
    status,
    result,
    cheatSpec,
    analysisId,
    loggedAt,
    error,
    retryable,
    reason,
    dailyLimit,
    reset,
  } = stream;

  useEffect(() => {
    const terminal = deriveTerminal(
      {
        status,
        result,
        cheatSpec,
        analysisId,
        loggedAt,
        error,
        retryable,
        reason,
        dailyLimit,
      },
      streamingMsgId,
      lastAnalysisIdRef.current
    );
    if (!terminal) return;

    if (terminal.analysisId) lastAnalysisIdRef.current = terminal.analysisId;
    if (terminal.kind === 'error' && terminal.error) {
      lastErrorRef.current = terminal.error;
    }

    setStreamingMsgId(null);

    setMessages((prev) =>
      prev.map((msg) =>
        msg.id === terminal.msgId ? { ...msg, ...terminal.patch } : msg
      )
    );

    const { failure } = terminal.patch;
    if (terminal.kind === 'error' && failure) {
      onFailed?.(terminal.msgId, failure);
    }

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
    retryable,
    reason,
    dailyLimit,
    reset,
    streamingMsgId,
    scrollToBottom,
    lastAnalysisIdRef,
    lastErrorRef,
    onAnalysisComplete,
    onFailed,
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
    if (!restoreRetry?.(msgId)) {
      setMessages((prev) => retractExchange(prev, msgId).messages);
    }
    reset();
  }, [
    status,
    reset,
    streamingMsgId,
    onPaymentRequired,
    restoreRetry,
    setStreamingMsgId,
    setMessages,
  ]);
}
