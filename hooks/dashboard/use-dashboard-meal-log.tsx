'use client';

import { useTranslations } from 'next-intl';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useStreamAnalysis } from '@/hooks/meals/analysis/use-stream-analysis';
import { pickLoaderIndex } from '@/lib/core/ui/loaders/registry';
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
}: {
  userId: string;
  todayDate: string;
  aiConsent: AiConsentGate;
}) {
  const t = useTranslations('dashboard');
  const stream = useStreamAnalysis({ aiConsent });

  const [submittedText, setSubmittedText] = useState<string | null>(null);
  const [loaderIndex, setLoaderIndex] = useState(0);
  const [restoredDraft, setRestoredDraft] = useState<{ text: string } | null>(
    null
  );
  const submittedAtRef = useRef<Date | null>(null);
  const attemptIdRef = useRef<string | null>(null);

  const { analyze, reset } = stream;

  const clearSubmitted = useCallback(() => {
    setSubmittedText(null);
    attemptIdRef.current = null;
  }, []);
  const isSaving = useDashboardAutoSave({
    userId,
    stream,
    todayDate,
    submittedText,
    submittedAtRef,
    onSaved: clearSubmitted,
  });

  const submit = useCallback(
    (text: string, options?: { retry?: boolean }) => {
      if (stream.isAnalyzing || isSaving) return;
      setSubmittedText(text);
      setRestoredDraft(null);
      setLoaderIndex(pickLoaderIndex());
      submittedAtRef.current = new Date();
      if (!options?.retry || !attemptIdRef.current) {
        attemptIdRef.current = crypto.randomUUID();
      }
      void analyze({
        message: text,
        loggedDate: todayDate,
        timezoneOffset: new Date().getTimezoneOffset(),
        mode: 'precise',
        attemptId: attemptIdRef.current,
      }).then((outcome) => {
        if (outcome !== 'consentDeclined') return;
        setRestoredDraft({ text });
        setSubmittedText(null);
        attemptIdRef.current = null;
        reset();
      });
    },
    [analyze, isSaving, reset, stream.isAnalyzing, todayDate]
  );

  const onRetry = useCallback(() => {
    if (submittedText) submit(submittedText, { retry: true });
  }, [submit, submittedText]);

  const onDismiss = useCallback(() => {
    if (submittedText) setRestoredDraft({ text: submittedText });
    setSubmittedText(null);
    attemptIdRef.current = null;
    reset();
  }, [reset, submittedText]);

  const ticker = useMemo<StreamTickerFrame | null>(() => {
    if (isSaving) {
      return { key: 'saving', kind: 'phase', text: t('saving'), stage: null };
    }
    return deriveStreamTicker(stream);
  }, [isSaving, stream, t]);

  const isActive = stream.isAnalyzing || isSaving;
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
    error: stream.status === 'error' ? stream.error : null,
    onRetry,
    onDismiss,
  };

  return { submit, streaming, restoredDraft };
}
