'use client';

import { useTranslations } from 'next-intl';
import { forwardRef, useState } from 'react';
import { CheatModePicker } from '@/components/logging/input/composer/cheat-mode-picker';
import { ComposerBarcode } from '@/components/logging/input/composer/composer-barcode';
import { ComposerSendButton } from '@/components/logging/input/composer/composer-send-button';
import { ComposerTextField } from '@/components/logging/input/composer/composer-text-field';
import type { MealInputProps } from '@/components/logging/input/composer/meal-input-props';
import { useMealInputState } from '@/components/logging/input/composer/use-meal-input-state';
import { useTouchSheet } from '@/components/logging/input/composer/use-touch-sheet';
import { ManualLoggingControls } from '@/components/logging/input/manual/manual-logging-controls';
import { ManualSheetLauncher } from '@/components/logging/input/manual/sheet/manual-sheet-launcher';
import { Voice } from '@/components/logging/input/voice/voice';
import { AiConsentRefusedNote } from '@/components/privacy/ai-consent-refused-note';
import type { MealInputHandle } from '@/lib/domain/logging/meal-input-handle';
import type { InputMode } from '@/lib/domain/logging/types';

export const MealInput = forwardRef<MealInputHandle, MealInputProps>(
  function MealInput(
    {
      userId,
      consentNotice,
      onSubmit,
      onCancel,
      disabled,
      mode = 'normal',
      onModeChange,
      cheatIntensity,
      onChangeIntensity,
      selectedDate,
      onBarcodeSuccess,
      aboveSlot,
      popupSlot,
      onTextareaKeyDown,
      onTextareaSync,
      hasExternalContent,
      popupListboxId,
      popupActiveDescendantId,
      isPopupOpen,
      mentionSegments,
      onManualSave,
    },
    ref
  ) {
    const t = useTranslations('logging');
    const touchSheet = useTouchSheet();
    const [isSheetOpen, setIsSheetOpen] = useState(false);
    const isManual = mode === 'manual';
    const isCheat = mode === 'cheat';
    const sheetSave = isManual && touchSheet ? onManualSave : undefined;

    const selectMode = (next: InputMode) => {
      onModeChange?.(next);
      setIsSheetOpen(next === 'manual' && touchSheet && !!onManualSave);
    };

    const {
      text,
      textareaRef,
      manualSearchRef,
      manualRows,
      manualName,
      setManualName,
      canSubmit,
      insertVoiceText,
      handleChange,
      handleKeyDown,
      handleRowChange,
      handleRowAdd,
      handleRowRemove,
    } = useMealInputState(ref, {
      userId,
      selectedDate,
      isManual,
      disabled,
      hasExternalContent,
      onSubmit,
      selectMode,
      onTextareaSync,
      onTextareaKeyDown,
    });

    const placeholder = isCheat ? t('cheatPlaceholder') : t('placeholder');

    const composer = (
      /* `relative` anchors popupSlot, which opens upward over the feed. */
      <div className="relative flex flex-col gap-2 rounded-2xl border border-kallo-border/40 bg-card p-3 shadow-[0_4px_20px_color-mix(in_srgb,var(--color-kallo-accent)_6%,transparent)] transition-all duration-300 focus-within:border-kallo-accent/40 focus-within:shadow-[0_4px_20px_color-mix(in_srgb,var(--color-kallo-accent)_12%,transparent)]">
        {popupSlot}

        {/* Manual mode: DB-backed ingredient rows */}
        {isManual && !sheetSave && (
          <ManualLoggingControls
            disabled={disabled}
            name={manualName}
            onNameChange={setManualName}
            rows={manualRows}
            onRowChange={handleRowChange}
            onRowAdd={handleRowAdd}
            onRowRemove={handleRowRemove}
            firstSearchRef={manualSearchRef}
          />
        )}

        {!isManual && aboveSlot}

        <div className="flex items-center gap-2">
          {!isManual && (
            <>
              <label htmlFor="meal-input" className="sr-only">
                {placeholder}
              </label>
              <ComposerTextField
                textareaRef={textareaRef}
                defaultValue={text}
                placeholder={placeholder}
                disabled={disabled}
                onChange={handleChange}
                onKeyDown={handleKeyDown}
                onSync={onTextareaSync}
                mentionSegments={mentionSegments}
                isPopupOpen={isPopupOpen}
                popupListboxId={popupListboxId}
                popupActiveDescendantId={popupActiveDescendantId}
              />
              {!disabled && userId && (
                <Voice
                  key={JSON.stringify([userId, mode])}
                  selectedDate={selectedDate}
                  userId={userId}
                  currentText={text}
                  onInsert={insertVoiceText}
                />
              )}
              {selectedDate && onBarcodeSuccess && (
                <ComposerBarcode
                  selectedDate={selectedDate}
                  disabled={disabled}
                  onSuccess={onBarcodeSuccess}
                />
              )}
            </>
          )}

          {sheetSave ? (
            <ManualSheetLauncher
              open={isSheetOpen}
              onOpenChange={setIsSheetOpen}
              disabled={disabled}
              onSave={sheetSave}
            />
          ) : (
            isManual && <div className="flex-1" />
          )}

          {onModeChange && (
            <CheatModePicker
              mode={mode}
              intensity={cheatIntensity ?? 'medium'}
              disabled={disabled}
              onChangeMode={selectMode}
              onChangeIntensity={(next) => onChangeIntensity?.(next)}
            />
          )}
          {/* The sheet has its own Save; an idle send beside it would mislead. */}
          {!sheetSave && (
            <ComposerSendButton
              showStop={Boolean(disabled && onCancel)}
              canSubmit={canSubmit}
              onSubmit={onSubmit}
              onCancel={onCancel}
            />
          )}
        </div>
      </div>
    );
    return (
      <>
        {!isManual && consentNotice?.draft === text && (
          <AiConsentRefusedNote onReview={consentNotice.onReview} />
        )}
        {composer}
      </>
    );
  }
);
