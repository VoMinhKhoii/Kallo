'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  type AnalyzeOutcome,
  applyStreamEvent,
  INITIAL_STREAM_STATE,
  isTerminalEvent,
  type StreamAnalysisState,
} from '@/lib/ai/streaming/client-state';
import { parseSSEChunk } from '@/lib/ai/streaming/encoder';
import {
  classifyPreStreamRefusal,
  preStreamErrorMessage,
} from '@/lib/ai/streaming/pre-stream-refusal';
import type { StreamEvent } from '@/lib/ai/streaming/types';
import type { ComposerPickRef } from '@/lib/domain/logging/relog/relog';
import type { AiConsentGate } from '@/lib/domain/privacy/consent-gate';

export interface StreamAnalyzeInput {
  message: string;
  loggedDate: string;
  timezoneOffset: number;
  mode?: 'precise' | 'cheat';
  cheatType?: string;
  cheatIntensity?: 'light' | 'medium' | 'heavy';
  clarifyAnswer?: string;
  inheritLoggedAt?: string;
  attemptId?: string;
  refs?: ComposerPickRef[];
  displayText?: string;
}

type SendOutcome =
  | Exclude<AnalyzeOutcome, 'consentDeclined'>
  | 'consentRequired';

const INACTIVITY_MS = 45_000;

export function useStreamAnalysis({ aiConsent }: { aiConsent: AiConsentGate }) {
  const [state, setState] = useState<StreamAnalysisState>(INITIAL_STREAM_STATE);
  const abortRef = useRef<AbortController | null>(null);
  const requestIdRef = useRef(0);

  const reset = useCallback(() => {
    setState(INITIAL_STREAM_STATE);
  }, []);

  const cancel = useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = null;
    setState(INITIAL_STREAM_STATE);
  }, []);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
      abortRef.current = null;
    };
  }, []);

  const processEvent = useCallback(
    (event: StreamEvent, thisRequestId: number) => {
      if (thisRequestId !== requestIdRef.current) return;
      setState((prev) => applyStreamEvent(prev, event));
    },
    []
  );

  const interruption = useCallback(
    (
      controller: AbortController,
      thisRequestId: number
    ): 'aborted' | 'notStaged' | null => {
      if (thisRequestId !== requestIdRef.current) return 'notStaged';
      return controller.signal.aborted ? 'aborted' : null;
    },
    []
  );

  const fail = useCallback((error: string) => {
    setState((prev) => ({
      ...prev,
      status: 'error',
      error,
      isAnalyzing: false,
    }));
  }, []);

  const send = useCallback(
    async (
      input: StreamAnalyzeInput,
      controller: AbortController,
      thisRequestId: number,
      consentGranted: boolean
    ): Promise<SendOutcome> => {
      let receivedTerminal = false;
      let durablyStaged = false;
      let timedOut = false;
      let watchdog: ReturnType<typeof setTimeout> | undefined;
      const clearWatchdog = () => {
        if (watchdog) clearTimeout(watchdog);
        watchdog = undefined;
      };
      const armWatchdog = () => {
        clearWatchdog();
        if (receivedTerminal) return;
        watchdog = setTimeout(() => {
          timedOut = true;
          controller.abort();
        }, INACTIVITY_MS);
      };
      const consume = (events: StreamEvent[]) => {
        for (const event of events) {
          if (isTerminalEvent(event)) receivedTerminal = true;
          if (event.type === 'analysis_complete') durablyStaged = true;
          processEvent(event, thisRequestId);
        }
      };

      try {
        const response = await fetch('/api/analyze-meal', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(input),
          signal: controller.signal,
        });

        if (thisRequestId !== requestIdRef.current) return 'notStaged';

        if (!response.ok) {
          const body = await response.json().catch(() => null);
          const halted = interruption(controller, thisRequestId);
          if (halted === 'notStaged') return halted;
          const refusal = classifyPreStreamRefusal(response.status, body);
          if (refusal === 'consentRequired' && !consentGranted) {
            return halted ?? 'consentRequired';
          }
          const error = preStreamErrorMessage(response.status, body);
          setState((prev) => ({
            ...prev,
            status: refusal === 'paymentRequired' ? 'paymentRequired' : 'error',
            error,
            isAnalyzing: false,
          }));
          if (halted) return halted;
          return refusal === 'paymentRequired'
            ? 'paymentRequired'
            : 'notStaged';
        }

        const reader = response.body?.getReader();
        if (!reader) {
          fail('No response stream available');
          return 'notStaged';
        }

        const decoder = new TextDecoder('utf-8');
        const buffer = { current: '' };

        armWatchdog();

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          if (thisRequestId !== requestIdRef.current) {
            reader.cancel();
            return 'notStaged';
          }

          consume(
            parseSSEChunk(decoder.decode(value, { stream: true }), buffer)
          );
          armWatchdog();
        }

        const finalChunk = decoder.decode();
        if (finalChunk) consume(parseSSEChunk(finalChunk, buffer));

        if (
          !receivedTerminal &&
          thisRequestId === requestIdRef.current &&
          !controller.signal.aborted
        ) {
          fail('Analysis stream ended unexpectedly');
        }
      } catch (error) {
        if (thisRequestId !== requestIdRef.current) return 'notStaged';

        if (error instanceof DOMException && error.name === 'AbortError') {
          if (timedOut) fail('Analysis timed out');
          return !timedOut && !durablyStaged ? 'aborted' : 'notStaged';
        }

        fail(error instanceof Error ? error.message : 'Failed to analyze meal');
      } finally {
        clearWatchdog();
      }
      return durablyStaged ? 'staged' : 'notStaged';
    },
    [fail, interruption, processEvent]
  );

  const analyze = useCallback(
    async (input: StreamAnalyzeInput): Promise<AnalyzeOutcome> => {
      abortRef.current?.abort();

      const controller = new AbortController();
      abortRef.current = controller;
      const thisRequestId = ++requestIdRef.current;
      const halted = () => interruption(controller, thisRequestId);

      setState({
        ...INITIAL_STREAM_STATE,
        status: 'connecting',
        isAnalyzing: true,
      });

      const declined = (): AnalyzeOutcome => {
        const stop = halted();
        if (stop) return stop;
        setState({ ...INITIAL_STREAM_STATE, status: 'consentRequired' });
        return 'consentDeclined';
      };

      const askedNow = !aiConsent.consented;
      if (!(await aiConsent.ensure())) return declined();
      const afterAsk = halted();
      if (afterAsk) return afterAsk;

      const outcome = await send(input, controller, thisRequestId, askedNow);
      if (outcome !== 'consentRequired') return outcome;
      const afterRefusal = halted();
      if (afterRefusal) return afterRefusal;
      if (!(await aiConsent.onRequired())) return declined();
      const afterReask = halted();
      if (afterReask) return afterReask;
      const resent = await send(input, controller, thisRequestId, true);
      return resent === 'consentRequired' ? 'notStaged' : resent;
    },
    [aiConsent, interruption, send]
  );

  return {
    ...state,
    analyze,
    cancel,
    reset,
  };
}
