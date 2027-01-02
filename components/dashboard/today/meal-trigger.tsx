'use client';

import { useTranslations } from 'next-intl';
import { useEffect, useRef, useState } from 'react';
import { MealTriggerNotice } from '@/components/dashboard/today/meal-trigger-notice';
import { CheatSliderForm } from '@/components/logging/feed/cheat/cheat-slider-card';
import { MealInput } from '@/components/logging/input/composer/meal-input';
import { ResponsiveSheet } from '@/components/shared/responsive-sheet';
import { ResponsiveSheetHeader } from '@/components/shared/responsive-sheet-header';
import { StreamTicker } from '@/components/shared/stream-ticker/stream-ticker';
import type { DashboardMealStream } from '@/hooks/dashboard/use-dashboard-meal-log';
import { useManualSave } from '@/hooks/meals/entry/use-manual-submit';
import { useBarcodeSuccess } from '@/hooks/meals/feed/use-feed-invalidation';
import { useLoggingMode } from '@/hooks/meals/feed/use-logging-mode';
import { useSaveManualMeal } from '@/hooks/meals/mutations/use-save-manual-meal';
import type { CheatIntensity } from '@/lib/core/types/cheat';
import type { MealInputHandle } from '@/lib/domain/logging/meal-input-handle';

interface MealTriggerProps {
  userId: string;
  todayDate: string;
  onSubmitMeal: (text: string, cheatIntensity?: CheatIntensity) => void;
  streaming: DashboardMealStream;
  restoredDraft?: { text: string } | null;
}

export function InlineMealTrigger({
  userId,
  todayDate,
  onSubmitMeal,
  streaming,
  restoredDraft,
}: MealTriggerProps) {
  const common = useTranslations('common');
  const tm = useTranslations('dashboard.mealTrigger');
  const tl = useTranslations('logging');
  const inputRef = useRef<MealInputHandle>(null);
  const wasActiveRef = useRef(false);
  const [mode, setMode] = useLoggingMode();
  const [intensity, setIntensity] = useState<CheatIntensity>('medium');
  const onBarcodeSuccess = useBarcodeSuccess(userId, todayDate);
  const onManualSave = useManualSave({
    saveManualMeal: useSaveManualMeal(userId),
    selectedDate: todayDate,
  });
  const { isActive, error, review } = streaming;

  const handleSubmit = () => {
    const meal = inputRef.current?.getText().trim();
    if (!meal || isActive || error || review) return;
    if (mode === 'cheat') onSubmitMeal(meal, intensity);
    else onSubmitMeal(meal);
  };

  useEffect(() => {
    if (
      (restoredDraft || wasActiveRef.current) &&
      !isActive &&
      !error &&
      !review
    )
      inputRef.current?.focus();
    wasActiveRef.current = isActive;
  }, [isActive, restoredDraft, error, review]);

  if (error || isActive) {
    return (
      <div className="flex min-h-13 min-w-0 items-center rounded-[26px] bg-card px-5 shadow-xs ring-1 ring-kallo-border/60">
        {error ? (
          <MealTriggerNotice streaming={streaming} />
        ) : (
          <StreamTicker
            frame={streaming.ticker}
            loaderIndex={streaming.loaderIndex}
            className="flex-1"
          />
        )}
      </div>
    );
  }

  return (
    <>
      <MealInput
        ref={inputRef}
        userId={userId}
        quick={{ draft: restoredDraft?.text ?? '', sendLabel: tm('send') }}
        selectedDate={todayDate}
        mode={mode}
        onModeChange={setMode}
        cheatIntensity={intensity}
        onChangeIntensity={setIntensity}
        onBarcodeSuccess={onBarcodeSuccess}
        onManualSave={onManualSave}
        disabled={!!review}
        consentNotice={streaming.consentNotice}
        onSubmit={handleSubmit}
      />
      {review && (
        <ResponsiveSheet
          open
          title={tl('mode.cheat')}
          onOpenChange={(open) => {
            if (!open) streaming.onDismiss();
          }}
        >
          <ResponsiveSheetHeader
            title={tl('mode.cheat')}
            closeLabel={common('close')}
            onClose={streaming.onDismiss}
          />
          <p className="-mt-2 truncate px-4 text-center text-detail text-kallo-text-muted">
            {review.userInput}
          </p>
          <div className="flex min-h-0 flex-col overflow-y-auto overscroll-contain px-4 pt-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
            <CheatSliderForm
              spec={review.spec}
              onClarify={review.onClarify}
              onConfirm={review.onConfirm}
              confirmation="idle"
            />
          </div>
        </ResponsiveSheet>
      )}
    </>
  );
}
