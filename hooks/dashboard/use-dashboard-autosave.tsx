'use client';

import { Undo2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { type RefObject, useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import type { useStreamAnalysis } from '@/hooks/meals/analysis/use-stream-analysis';
import { useConfirmMeal } from '@/hooks/meals/mutations/use-confirm-meal';
import { useDeleteMeal } from '@/hooks/meals/mutations/use-delete-meal';

export function useDashboardAutoSave(args: {
  userId: string;
  stream: ReturnType<typeof useStreamAnalysis>;
  todayDate: string;
  submittedText: string | null;
  submittedAtRef: RefObject<Date | null>;
  onSaved: () => void;
}): boolean {
  const { userId, stream, todayDate, submittedText, submittedAtRef, onSaved } =
    args;
  const t = useTranslations('dashboard');
  const { mutate: confirm } = useConfirmMeal(userId);
  const { mutate: removeMeal } = useDeleteMeal(userId, todayDate);
  const { reset } = stream;

  const [isSaving, setIsSaving] = useState(false);
  const confirmedAnalysisRef = useRef<string | null>(null);

  useEffect(() => {
    if (stream.status !== 'done' || !stream.result || !stream.analysisId) {
      return;
    }
    if (confirmedAnalysisRef.current === stream.analysisId) return;
    confirmedAnalysisRef.current = stream.analysisId;

    const mealId = crypto.randomUUID();
    setIsSaving(true);
    confirm(
      {
        analysisId: stream.analysisId,
        mealId,
        originDate: todayDate,
        parsedMeal: stream.result,
        rawInput: submittedText ?? '',
        loggedAt: (submittedAtRef.current ?? new Date()).toISOString(),
      },
      {
        onSuccess: () => {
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
          onSaved();
          reset();
        },
        onError: () => {
          confirmedAnalysisRef.current = null;
        },
        onSettled: () => {
          setIsSaving(false);
        },
      }
    );
  }, [
    confirm,
    removeMeal,
    reset,
    onSaved,
    stream.analysisId,
    stream.result,
    stream.status,
    submittedText,
    submittedAtRef,
    t,
    todayDate,
  ]);

  return isSaving;
}
