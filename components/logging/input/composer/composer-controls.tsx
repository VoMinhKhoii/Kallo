import { Camera } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { type ReactNode, useState } from 'react';
import { ScanDialog } from '@/components/logging/input/scan/dialog';
import { cn } from '@/lib/core/ui/cn';
import type { InputMode } from '@/lib/domain/logging/types';
import { ComposerRoundButton } from './composer-round-button';
import { ComposerSendButton } from './composer-send-button';
import type { MealInputProps } from './meal-input-props';
import { ModePicker } from './mode-picker/mode-picker';

interface ComposerControlsProps extends Pick<
  MealInputProps,
  | 'onModeChange'
  | 'cheatIntensity'
  | 'onChangeIntensity'
  | 'onSubmit'
  | 'onCancel'
  | 'selectedDate'
  | 'onBarcodeSuccess'
  | 'disabled'
> {
  mode: InputMode;
  expanded: boolean;
  canSubmit: boolean;
  sendLabel?: string;
  voice: ReactNode;
  sheet: ReactNode;
}

export function ComposerControls({
  mode,
  onModeChange,
  cheatIntensity,
  onChangeIntensity,
  selectedDate,
  onBarcodeSuccess,
  disabled,
  onSubmit,
  onCancel,
  expanded,
  canSubmit,
  sendLabel,
  voice,
  sheet,
}: ComposerControlsProps) {
  const t = useTranslations('logging');
  const [scanning, setScanning] = useState(false);
  const openScan =
    selectedDate && onBarcodeSuccess && !disabled
      ? () => setScanning(true)
      : undefined;
  const showStop = Boolean(disabled && onCancel);
  const reveal = expanded || showStop;
  return (
    <div className="pointer-events-none absolute inset-x-1 bottom-1 flex h-11 items-center">
      {onModeChange && (
        <ModePicker
          mode={mode}
          intensity={cheatIntensity ?? 'medium'}
          disabled={disabled}
          expanded={expanded && !disabled}
          onChangeMode={onModeChange}
          onChangeIntensity={onChangeIntensity}
          onScan={openScan}
        />
      )}
      {sheet ? (
        <div className="pointer-events-auto flex min-w-0 flex-1">{sheet}</div>
      ) : (
        <>
          <div
            onMouseDown={(event) => event.preventDefault()}
            className={cn(
              'pointer-events-auto ml-auto flex h-11 shrink-0 items-center motion-safe:transition-[margin] motion-safe:duration-400 motion-safe:ease-[cubic-bezier(0.2,0.8,0.2,1)]',
              reveal && 'mr-11'
            )}
          >
            {voice}
            {mode !== 'manual' && openScan && (
              <ComposerRoundButton
                quiet
                onClick={openScan}
                aria-label={t('barcodeScan')}
              >
                <Camera aria-hidden className="size-icon-primary" />
              </ComposerRoundButton>
            )}
          </div>
          <ComposerSendButton
            visible={reveal}
            sendLabel={sendLabel}
            showStop={showStop}
            canSubmit={canSubmit}
            onSubmit={onSubmit}
            onCancel={onCancel}
          />
        </>
      )}
      {scanning && selectedDate && onBarcodeSuccess && (
        <ScanDialog
          isOpen
          onOpenChange={setScanning}
          selectedDate={selectedDate}
          onSuccess={onBarcodeSuccess}
        />
      )}
    </div>
  );
}
