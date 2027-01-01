'use client';

import { useTranslations } from 'next-intl';
import { type RefObject, useCallback, useRef } from 'react';
import { toast } from 'sonner';
import type { useSaveManualMeal } from '@/hooks/meals/mutations/use-save-manual-meal';
import {
  completeItems,
  type ManualMealItem,
  rowIsComplete,
} from '@/lib/domain/logging/manual-logging';
import type { MealInputHandle } from '@/lib/domain/logging/meal-input-handle';
import {
  ManualSaveBusyError,
  manualSaveKey,
  SaveNotSentError,
} from '@/lib/domain/meals/save/manual-save-attempt';
import { track } from '@/lib/infra/telemetry/analytics/track';

export type ManualSave = (
  items: ManualMealItem[],
  name: string,
  rowIds: readonly string[]
) => Promise<void>;

export function useManualSave(args: {
  saveManualMeal: ReturnType<typeof useSaveManualMeal>;
  selectedDate: string;
  scrollToBottom?: () => void;
}): ManualSave {
  const { saveManualMeal, selectedDate, scrollToBottom } = args;
  const t = useTranslations('logging.feedArea');
  const retained = useRef<{ key: string; mealId: string } | null>(null);
  const inFlight = useRef<{ key: string; promise: Promise<void> } | null>(null);

  return useCallback(
    async (items, name, rowIds) => {
      const key = manualSaveKey({
        userId: saveManualMeal.userId,
        date: selectedDate,
        rowIds,
        items,
        name,
      });
      const running = inFlight.current;
      if (running) {
        if (running.key === key) return running.promise;
        throw new ManualSaveBusyError();
      }
      const attempt =
        retained.current?.key === key
          ? retained.current
          : { key, mealId: crypto.randomUUID() };
      retained.current = attempt;

      const promise = (async () => {
        const saving = saveManualMeal.mutateAsync({
          mealId: attempt.mealId,
          originDate: selectedDate,
          loggedDate: selectedDate,
          timezoneOffset: new Date().getTimezoneOffset(),
          items,
          name: name.trim() || undefined,
        });
        scrollToBottom?.();
        await saving;
        if (retained.current === attempt) retained.current = null;
        toast.success(t('savedMeal'));
        track('meal_logged', { method: 'manual' });
      })();
      inFlight.current = { key, promise };
      try {
        await promise;
      } finally {
        if (inFlight.current?.promise === promise) inFlight.current = null;
      }
    },
    [saveManualMeal, selectedDate, scrollToBottom, t]
  );
}

export function useManualSubmit(args: {
  inputRef: RefObject<MealInputHandle | null>;
  save: ManualSave;
  isSaving: boolean;
}) {
  const { inputRef, save, isSaving } = args;
  const t = useTranslations('logging');
  return useCallback(() => {
    const input = inputRef.current;
    if (!input || isSaving) return;
    const rows = input.getManualRows();
    const items = completeItems(rows);
    if (items.length === 0) return;
    const name = input.getManualName();
    const rowIds = rows.filter(rowIsComplete).map((row) => row.id);
    save(items, name, rowIds).then(
      () => {
        const current = inputRef.current ?? input;
        if (
          current.getManualRows() === rows &&
          current.getManualName() === name
        ) {
          input.clear();
        }
      },
      (error) => {
        if (error instanceof ManualSaveBusyError) return;
        toast.error(
          t(
            error instanceof SaveNotSentError
              ? 'feedArea.saveError'
              : 'manualLogging.saveUnconfirmed'
          )
        );
      }
    );
  }, [inputRef, save, isSaving, t]);
}
