'use client';

import { useTranslations } from 'next-intl';
import {
  type Dispatch,
  type MutableRefObject,
  type SetStateAction,
  useCallback,
  useRef,
} from 'react';
import { toast } from 'sonner';
import type {
  StreamAnalyzeInput,
  useStreamAnalysis,
} from '@/hooks/meals/analysis/use-stream-analysis';
import type { useSubmitGuard } from '@/hooks/ui/use-submit-guard';
import type { AnalyzeOutcome } from '@/lib/ai/streaming/client-state';
import type { AnalysisFailure, ChatMessage } from '@/lib/core/types/meal';
import { retractExchange } from '@/lib/domain/logging/retract-exchange';

const GATED: ReadonlySet<AnalyzeOutcome> = new Set([
  'consentDeclined',
  'consentRefused',
  'paymentRequired',
  'aborted',
]);

export interface FailedAttemptActions {
  canRetry: (message: ChatMessage) => boolean;
  isBusy: boolean;
  onRetry: (message: ChatMessage) => void;
  onDiscard: (message: ChatMessage) => void;
}

export function useFailureExplanation() {
  const t = useTranslations('logging');
  return (failure: AnalysisFailure | undefined) => {
    if (failure?.dailyLimit) return t('failedAttempt.dailyLimit.card');
    if (failure?.reason) return failure.reason;
    return t(
      failure?.retryable === false
        ? 'failedAttempt.cannotRetry'
        : 'failedAttempt.message'
    );
  };
}

export function useFailedAttemptRetry(args: {
  stream: Pick<
    ReturnType<typeof useStreamAnalysis>,
    'analyze' | 'isAnalyzing' | 'getRequest'
  >;
  setMessages: Dispatch<SetStateAction<ChatMessage[]>>;
  setStreamingMsgId: (id: string | null) => void;
  lastAnalysisIdRef: MutableRefObject<string | null>;
  lastErrorRef: MutableRefObject<string | null>;
  guard: ReturnType<typeof useSubmitGuard>['guard'];
}) {
  const {
    stream,
    setMessages,
    setStreamingMsgId,
    lastAnalysisIdRef,
    lastErrorRef,
    guard,
  } = args;
  const requests = useRef(new Map<string, StreamAnalyzeInput>());
  const retried = useRef<ChatMessage | null>(null);
  const { getRequest } = stream;
  const explain = useFailureExplanation();

  const restoreRetry = useCallback(
    (msgId: string) => {
      const original = retried.current;
      if (original?.id !== msgId) return false;
      setMessages((prev) => prev.map((m) => (m.id === msgId ? original : m)));
      return true;
    },
    [setMessages]
  );

  const rememberFailed = useCallback(
    (msgId: string, failure: AnalysisFailure) => {
      const request = getRequest();
      if (request) requests.current.set(msgId, request);
      toast.error(explain(failure), { id: `analysis-failed-${msgId}` });
    },
    [getRequest, explain]
  );

  const canRetry = (message: ChatMessage) =>
    Boolean(message.failure?.retryable && requests.current.has(message.id));

  const onRetry = (message: ChatMessage) => {
    const request = requests.current.get(message.id);
    if (!request || !message.failure?.retryable || stream.isAnalyzing) return;
    void guard(async () => {
      retried.current = message;
      setStreamingMsgId(message.id);
      lastAnalysisIdRef.current = null;
      lastErrorRef.current = null;
      setMessages((prev) =>
        prev.map((m) =>
          m.id === message.id
            ? {
                ...m,
                failure: undefined,
                isStreaming: true,
                streamingPhase: 'waiting',
              }
            : m
        )
      );
      const outcome = await stream.analyze(request);
      if (GATED.has(outcome)) {
        restoreRetry(message.id);
        return;
      }
      if (retried.current === message) retried.current = null;
      if (outcome !== 'notStaged') requests.current.delete(message.id);
    });
  };

  const onDiscard = (message: ChatMessage) => {
    requests.current.delete(message.id);
    if (retried.current?.id === message.id) retried.current = null;
    setMessages((prev) => retractExchange(prev, message.id).messages);
  };

  const failedAttempt: FailedAttemptActions = {
    canRetry,
    isBusy: stream.isAnalyzing,
    onRetry,
    onDiscard,
  };

  return { rememberFailed, restoreRetry, failedAttempt };
}
