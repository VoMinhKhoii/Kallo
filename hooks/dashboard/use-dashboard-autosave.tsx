'use client';

import { Undo2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { type Dispatch, useEffect, useRef } from 'react';
import { toast } from 'sonner';
import type { useStreamAnalysis } from '@/hooks/meals/analysis/use-stream-analysis';
import { useConfirmMeal } from '@/hooks/meals/mutations/use-confirm-meal';
import { useDeleteMeal } from '@/hooks/meals/mutations/use-delete-meal';
import type { QuickLog, QuickLogEvent } from '@/lib/domain/dashboard/quick-log';

export function useDashboardAutoSave(args: {
  userId: string;
  stream: ReturnType<typeof useStreamAnalysis>;
  todayDate: string;
  log: QuickLog;
  dispatch: Dispatch<QuickLogEvent>;
}): void {
  const { userId, stream, todayDate, log, dispatch } = args;
  const t = useTranslations('dashboard');
  const { mutateAsync: confirm } = useConfirmMeal(userId);
  const { mutate: removeMeal } = useDeleteMeal(userId, todayDate);
  const { reset } = stream;
  const savedFor = useRef<QuickLog | null>(null);

  useEffect(() => {
    if (log.phase !== 'analyzing') return;
    if (stream.status === 'error' && stream.error !== null) {
      dispatch({ type: 'analysisFailed', message: stream.error });
      return;
    }
    if (stream.status !== 'done' || !stream.result || !stream.analysisId) {
      return;
    }
    if (savedFor.current === log) return;
    savedFor.current = log;

    const mealId = crypto.randomUUID();
    dispatch({ type: 'staged', analysisId: stream.analysisId });
    confirm({
      analysisId: stream.analysisId,
      mealId,
      originDate: todayDate,
      parsedMeal: stream.result,
      rawInput: log.text,
      loggedAt: log.sentAt.toISOString(),
    }).then(
      () => {
        const toastId = toast.success(t('streaming.saved'), {
          action: (
            <button
              type="button"
              onClick={() => {
                removeMeal({ mealId });
                toast.dismiss(toastId);
              }}
              className="ml-auto flex shrink-0 items-center gap-1.5 rounded-lg bg-kallo-btn px-2.5 py-1.5 font-medium text-kallo-btn-ink text-xs transition-colors hover:bg-kallo-btn-hover"
            >
              <Undo2 aria-hidden className="h-3.5 w-3.5" />
              {t('streaming.undo')}
            </button>
          ),
        });
        dispatch({ type: 'saved' });
        reset();
      },
      () => {
        dispatch({ type: 'saveFailed', message: t('streaming.saveFailed') });
        reset();
      }
    );
  }, [
    confirm,
    dispatch,
    log,
    removeMeal,
    reset,
    stream.analysisId,
    stream.error,
    stream.result,
    stream.status,
    t,
    todayDate,
  ]);
}
