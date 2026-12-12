'use client';

import { useTranslations } from 'next-intl';
import { useCallback, useEffect, useMemo, useReducer, useState } from 'react';
import {
  type StreamAnalyzeInput,
  useStreamAnalysis,
} from '@/hooks/meals/analysis/use-stream-analysis';
import { pickLoaderIndex } from '@/lib/core/ui/loaders/registry';
import {
  attemptIdForSubmit,
  INITIAL_QUICK_LOG,
  stepQuickLog,
} from '@/lib/domain/dashboard/quick-log';
import {
  deriveStreamTicker,
  type StreamTickerFrame,
} from '@/lib/domain/logging/stream-ticker';
import type { AiConsentGate } from '@/lib/domain/privacy/consent-gate';
import { useDashboardAutoSave } from './use-dashboard-autosave';

export interface DashboardMealStream {
  isActive: boolean;
  ticker: StreamTickerFrame | null;
  loaderIndex: number;
  error: string | null;
  onRetry: () => void;
  onDismiss: () => void;
}

export function useDashboardMealLog({
  userId,
  todayDate,
  aiConsent,
  openPaywall,
}: {
  userId: string;
  todayDate: string;
  aiConsent: AiConsentGate;
  openPaywall: () => void;
}) {
  const t = useTranslations('dashboard');
  const stream = useStreamAnalysis({ aiConsent });
  const [log, dispatch] = useReducer(stepQuickLog, INITIAL_QUICK_LOG);
  const [loaderIndex, setLoaderIndex] = useState(0);

  const { analyze, reset } = stream;

  useDashboardAutoSave({ userId, stream, todayDate, log, dispatch });

  const run = useCallback(
    (input: StreamAnalyzeInput) => {
      setLoaderIndex(pickLoaderIndex());
      void analyze(input).then((outcome) => {
        if (outcome === 'consentDeclined') {
          dispatch({ type: 'consentDeclined' });
          reset();
        } else if (outcome === 'paymentRequired') {
          dispatch({ type: 'locked' });
          reset();
          openPaywall();
        } else if (outcome === 'aborted') {
          dispatch({ type: 'interrupted' });
          reset();
        }
      });
    },
    [analyze, openPaywall, reset]
  );

  const analysisInput = useCallback(
    (text: string, attemptId: string): StreamAnalyzeInput => ({
      message: text,
      loggedDate: todayDate,
      timezoneOffset: new Date().getTimezoneOffset(),
      mode: 'precise',
      attemptId,
    }),
    [todayDate]
  );

  const submit = useCallback(
    (text: string) => {
      if (log.phase !== 'idle') return;
      const attemptId = attemptIdForSubmit(log, text, crypto.randomUUID());
      dispatch({ type: 'submitted', text, attemptId, sentAt: new Date() });
      run(analysisInput(text, attemptId));
    },
    [analysisInput, log, run]
  );

  const onRetry = useCallback(() => {
    if (log.phase !== 'failed') return;
    dispatch({ type: 'retried', sentAt: new Date() });
    run(analysisInput(log.text, log.attemptId));
  }, [analysisInput, log, run]);

  const onDismiss = useCallback(() => {
    dispatch({ type: 'dismissed' });
    reset();
  }, [reset]);

  const isSaving = log.phase === 'saving';
  const ticker = useMemo<StreamTickerFrame | null>(() => {
    if (isSaving) {
      return { key: 'saving', kind: 'phase', text: t('saving'), stage: null };
    }
    return deriveStreamTicker(stream);
  }, [isSaving, stream, t]);

  const isActive = log.phase === 'analyzing' || isSaving;
  useEffect(() => {
    if (isActive) {
      document.body.setAttribute('data-meal-streaming', '');
    } else {
      document.body.removeAttribute('data-meal-streaming');
    }
    return () => document.body.removeAttribute('data-meal-streaming');
  }, [isActive]);

  const streaming: DashboardMealStream = {
    isActive,
    ticker,
    loaderIndex,
    error: log.phase === 'failed' ? log.message : null,
    onRetry,
    onDismiss,
  };

  const restoredDraft = log.phase === 'idle' ? log.restoredDraft : null;
  return { submit, streaming, restoredDraft };
}
