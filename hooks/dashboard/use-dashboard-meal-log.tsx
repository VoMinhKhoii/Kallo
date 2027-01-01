'use client';

import { QueryClientProvider, useQueryClient } from '@tanstack/react-query';
import { Undo2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useCallback, useEffect, useState, useSyncExternalStore } from 'react';
import { toast } from 'sonner';
import { useStreamAnalysis } from '@/hooks/meals/analysis/use-stream-analysis';
import { useConfirmMeal } from '@/hooks/meals/mutations/use-confirm-meal';
import { useDeleteMeal } from '@/hooks/meals/mutations/use-delete-meal';
import {
  type ConsentRefusalNotice,
  useConsentRefusal,
} from '@/hooks/privacy/use-consent-refusal';
import type {
  CheatIntensity,
  CheatSliderLevels,
  CheatSliderSpec,
} from '@/lib/core/types/cheat';
import { pickLoaderIndex } from '@/lib/core/ui/loaders/registry';
import { UNDO_WINDOW_MS } from '@/lib/core/ui/undo-toast';
import {
  createQuickLog,
  type QuickLogEvent,
} from '@/lib/domain/dashboard/quick-log';
import {
  deriveStreamTicker,
  type StreamTickerFrame,
} from '@/lib/domain/logging/stream-ticker';
import { PendingMealUnavailable } from '@/lib/domain/meals/save/optimistic-meal';
import type { AiConsentGate } from '@/lib/domain/privacy/consent-gate';

export interface DashboardMealStream {
  isActive: boolean;
  ticker: StreamTickerFrame | null;
  loaderIndex: number;
  error: string | null;
  estimateGone?: boolean;
  consentNotice: ConsentRefusalNotice | null;
  review?: {
    spec: CheatSliderSpec;
    userInput: string;
    onConfirm: (levels: CheatSliderLevels) => void;
    onClarify: (answer: string) => void;
  };
  onRetry: () => void;
  onDismiss: () => void;
}

interface UndoProps {
  userId: string;
  originDate: string;
  mealId: string;
  label: string;
}

function Undo({ userId, originDate, mealId, label }: UndoProps) {
  const { mutate: removeMeal } = useDeleteMeal(userId, originDate);
  return (
    <button
      type="button"
      onClick={() => {
        removeMeal({ mealId });
        toast.dismiss(mealId);
      }}
      className="ml-auto flex shrink-0 items-center gap-1.5 rounded-lg bg-kallo-btn px-2.5 py-1.5 font-medium text-kallo-btn-ink text-xs transition-colors hover:bg-kallo-btn-hover"
    >
      <Undo2 aria-hidden className="h-3.5 w-3.5" />
      {label}
    </button>
  );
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
  const client = useQueryClient();
  const { mutateAsync: confirm } = useConfirmMeal(userId, {
    inlineErrors: true,
  });
  const stream = useStreamAnalysis({ aiConsent });
  const {
    analyze,
    reset,
    status,
    error,
    analysisId,
    result,
    cheatSpec,
    loggedAt,
  } = stream;
  const [{ advance, getSnapshot, subscribe }] = useState(createQuickLog);
  const log = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
  const [loaderIndex, setLoaderIndex] = useState(0);
  const [startedAttempt, setStartedAttempt] = useState<string | null>(null);
  const refusal = useConsentRefusal(aiConsent, `${userId}:${todayDate}`);
  const { onStart: clearRefusal, onRefused } = refusal;

  const run = useCallback(
    (event: QuickLogEvent) => {
      const next = advance(log, event);
      if (!next) return;
      if (next.phase === 'analyzing') {
        setLoaderIndex(pickLoaderIndex());
        setStartedAttempt(null);
        void analyze(
          {
            message: next.draft.text,
            attemptId: next.draft.attemptId,
            loggedDate: next.originDate,
            timezoneOffset: next.sentAt.getTimezoneOffset(),
            mode: next.draft.cheatIntensity ? 'cheat' : 'precise',
            cheatIntensity: next.draft.cheatIntensity,
            clarifyAnswer: next.clarifyAnswer,
          },
          () => {
            clearRefusal();
            setStartedAttempt(next.draft.attemptId);
          }
        ).then((outcome) => {
          if (outcome === 'staged' || outcome === 'notStaged') return;
          if (!advance(next, { type: 'interrupted' })) return;
          reset();
          if (outcome === 'paymentRequired') openPaywall();
          if (outcome === 'consentRefused') onRefused(next.draft.text);
        });
        return;
      }

      reset();
      if (next.phase !== 'saving') return;
      const { input } = next;
      void confirm(input).then(
        () => {
          if (!advance(next, { type: 'saved' })) return;
          toast.success(t('streaming.saved'), {
            id: input.mealId,
            duration: UNDO_WINDOW_MS,
            action: (
              <QueryClientProvider client={client}>
                <Undo
                  userId={userId}
                  originDate={input.originDate}
                  mealId={input.mealId}
                  label={t('streaming.undo')}
                />
              </QueryClientProvider>
            ),
          });
        },
        (error: unknown) =>
          advance(
            next,
            error instanceof PendingMealUnavailable
              ? { type: 'unavailable', message: error.message }
              : { type: 'failed', message: t('streaming.saveFailed') }
          )
      );
    },
    [
      advance,
      analyze,
      clearRefusal,
      client,
      confirm,
      log,
      onRefused,
      openPaywall,
      reset,
      t,
      userId,
    ]
  );

  useEffect(() => {
    if (log.phase !== 'analyzing') return;
    if (
      status === 'done' &&
      log.draft.cheatIntensity &&
      cheatSpec &&
      (analysisId || cheatSpec.clarifyingQuestion)
    ) {
      run({ type: 'estimated', spec: cheatSpec, analysisId, loggedAt });
    } else if (analysisId && result && !log.draft.cheatIntensity) {
      run({
        type: 'staged',
        analysisId,
        parsedMeal: result,
        loggedAt,
        mealId: crypto.randomUUID(),
      });
    } else if (status === 'error' && error !== null) {
      run({ type: 'failed', message: error });
    } else if (status === 'done') {
      run({ type: 'failed', message: t('streaming.saveFailed') });
    }
  }, [analysisId, cheatSpec, error, log, loggedAt, result, run, status, t]);

  const isActive =
    log.phase === 'saving' ||
    (log.phase === 'analyzing' && startedAttempt === log.draft.attemptId);
  useEffect(() => {
    if (!isActive) return;
    document.body.setAttribute('data-meal-streaming', '');
    return () => document.body.removeAttribute('data-meal-streaming');
  }, [isActive]);

  const streaming: DashboardMealStream = {
    isActive,
    ticker:
      log.phase === 'saving'
        ? { key: 'saving', kind: 'phase', text: t('saving'), stage: null }
        : deriveStreamTicker(stream),
    loaderIndex,
    error: log.phase === 'failed' ? log.message : null,
    estimateGone: log.phase === 'failed' && log.estimateGone,
    consentNotice: refusal.notice,
    review:
      log.phase === 'review'
        ? {
            spec: log.spec,
            userInput: log.draft.text,
            onConfirm: (levels) =>
              run({ type: 'confirmed', levels, mealId: crypto.randomUUID() }),
            onClarify: (answer) => run({ type: 'answered', answer }),
          }
        : undefined,
    onRetry: () => run({ type: 'retried' }),
    onDismiss: () => run({ type: 'dismissed' }),
  };

  const submit = (text: string, cheatIntensity?: CheatIntensity) =>
    run({
      type: 'submitted',
      draft: { text, cheatIntensity, attemptId: crypto.randomUUID() },
      originDate: todayDate,
      sentAt: new Date(),
    });
  const restoredDraft =
    log.phase === 'idle'
      ? (log.restored?.draft ?? null)
      : log.phase === 'review' || (log.phase === 'analyzing' && !isActive)
        ? log.draft
        : null;
  return { submit, streaming, restoredDraft };
}
