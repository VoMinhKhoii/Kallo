'use client';

import { useTranslations } from 'next-intl';
import { forwardRef, useState } from 'react';
import { ComposerControls } from '@/components/logging/input/composer/composer-controls';
import { ComposerTextField } from '@/components/logging/input/composer/composer-text-field';
import type { MealInputProps } from '@/components/logging/input/composer/meal-input-props';
import { useMealInputState } from '@/components/logging/input/composer/use-meal-input-state';
import { useTouchSheet } from '@/components/logging/input/composer/use-touch-sheet';
import { ManualLoggingControls } from '@/components/logging/input/manual/manual-logging-controls';
import { ManualSheetLauncher } from '@/components/logging/input/manual/sheet/manual-sheet-launcher';
import { useVoice } from '@/components/logging/input/voice/voice';
import { AiConsentRefusedNote } from '@/components/privacy/ai-consent-refused-note';
import { cn } from '@/lib/core/ui/cn';
import type { MealInputHandle } from '@/lib/domain/logging/meal-input-handle';
import type { InputMode } from '@/lib/domain/logging/types';

export const MealInput = forwardRef<MealInputHandle, MealInputProps>(
  function MealInput(
    {
      userId,
      quick,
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
    const sheetMode = touchSheet || !!quick;
    const [isSheetOpen, setIsSheetOpen] = useState(false);
    const [editing, setEditing] = useState(false);
    const isManual = mode === 'manual';
    const isCheat = mode === 'cheat';
    const sheetSave = isManual && sheetMode ? onManualSave : undefined;

    const selectMode = (next: InputMode) => {
      onModeChange?.(next);
      setIsSheetOpen(next === 'manual' && sheetMode && !!onManualSave);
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
      draftOwner: quick ? undefined : userId,
      initialText: quick?.draft,
      selectedDate,
      isManual,
      disabled,
      hasExternalContent,
      onSubmit,
      selectMode,
      onTextareaSync,
      onTextareaKeyDown,
    });

    const expanded = isManual
      ? !sheetSave
      : editing || text.length > 0 || Boolean(hasExternalContent);
    const placeholder = t(
      isCheat && expanded ? 'cheatPlaceholder' : 'composerPlaceholder'
    );
    const { mic, bar } = useVoice({
      userId,
      mode,
      selectedDate,
      currentText: text,
      disabled,
      textareaRef,
      onInsert: insertVoiceText,
    });

    return (
      <>
        {!bar && !isManual && consentNotice?.draft === text && (
          <AiConsentRefusedNote onReview={consentNotice.onReview} />
        )}
        <div className="relative rounded-[26px] bg-card shadow-xs ring-1 ring-kallo-border/60">
          {!bar && popupSlot}
          {isManual && !sheetSave && (
            <div className="px-4 pt-4">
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
            </div>
          )}
          {!bar && !isManual && aboveSlot && (
            <div className="px-4 pt-4 empty:hidden">{aboveSlot}</div>
          )}
          {bar}
          <div
            hidden={!!bar}
            inert={!!bar}
            className={cn(
              'relative min-h-13 motion-safe:transition-[padding-bottom] motion-safe:duration-400 motion-safe:ease-[cubic-bezier(0.2,0.8,0.2,1)]',
              !isManual && expanded && 'pb-11'
            )}
            onBlur={(event) => {
              if (
                !event.currentTarget.contains(event.relatedTarget) &&
                !event.relatedTarget?.closest?.('[data-composer-menu]')
              )
                setEditing(false);
            }}
          >
            {!isManual && (
              <ComposerTextField
                limited={!!quick}
                textareaRef={textareaRef}
                defaultValue={text}
                placeholder={placeholder}
                expanded={expanded}
                hasMode={!!onModeChange}
                hasCamera={!!selectedDate && !!onBarcodeSuccess}
                hasVoice={!!mic}
                onFocus={() => setEditing(true)}
                disabled={disabled}
                onChange={handleChange}
                onKeyDown={handleKeyDown}
                onSync={onTextareaSync}
                mentionSegments={mentionSegments}
                isPopupOpen={isPopupOpen}
                popupListboxId={popupListboxId}
                popupActiveDescendantId={popupActiveDescendantId}
              />
            )}
            <ComposerControls
              sendLabel={quick?.sendLabel}
              mode={mode}
              onModeChange={onModeChange && selectMode}
              cheatIntensity={cheatIntensity}
              onChangeIntensity={onChangeIntensity}
              expanded={expanded}
              disabled={disabled}
              selectedDate={selectedDate}
              onBarcodeSuccess={onBarcodeSuccess}
              canSubmit={canSubmit}
              onSubmit={onSubmit}
              onCancel={onCancel}
              voice={mic}
              sheet={
                sheetSave && (
                  <ManualSheetLauncher
                    open={isSheetOpen}
                    onOpenChange={setIsSheetOpen}
                    disabled={disabled}
                    onSave={sheetSave}
                  />
                )
              }
            />
          </div>
        </div>
      </>
    );
  }
);
