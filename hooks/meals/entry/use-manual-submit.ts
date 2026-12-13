'use client';

import { useTranslations } from 'next-intl';
import { type RefObject, useCallback } from 'react';
import { toast } from 'sonner';
import type { useSaveManualMeal } from '@/hooks/meals/mutations/use-save-manual-meal';
import {
  completeItems,
  type ManualMealItem,
} from '@/lib/domain/logging/manual-logging';
import type { MealInputHandle } from '@/lib/domain/logging/meal-input-handle';
import { track } from '@/lib/infra/telemetry/analytics/track';

export type ManualSave = (
  items: ManualMealItem[],
  name: string
) => Promise<void>;

export function useManualSave(args: {
  saveManualMeal: ReturnType<typeof useSaveManualMeal>;
  selectedDate: string;
  scrollToBottom: () => void;
}): ManualSave {
  const { saveManualMeal, selectedDate, scrollToBottom } = args;
  const t = useTranslations('logging.feedArea');

  return useCallback(
    async (items, name) => {
      const saving = saveManualMeal.mutateAsync({
        mealId: crypto.randomUUID(),
        originDate: selectedDate,
        loggedDate: selectedDate,
        timezoneOffset: new Date().getTimezoneOffset(),
        items,
        name: name.trim() || undefined,
      });
      scrollToBottom();
      await saving;
      toast.success(t('savedMeal'));
      track('meal_logged', { method: 'manual' });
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
  return useCallback(() => {
    const input = inputRef.current;
    if (!input || isSaving) return;
    const rows = input.getManualRows();
    const items = completeItems(rows);
    if (items.length === 0) return;
    const name = input.getManualName();
    save(items, name).then(
      () => {
        const current = inputRef.current ?? input;
        if (
          current.getManualRows() === rows &&
          current.getManualName() === name
        ) {
          input.clear();
        }
      },
      () => {}
    );
  }, [inputRef, save, isSaving]);
}
