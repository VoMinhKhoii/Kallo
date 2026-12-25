'use client';

import { Camera, Check, ImageUp, Keyboard, PencilLine } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useRef } from 'react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { cn } from '@/lib/core/ui/cn';
import { SCAN_BARE, SCAN_PRIMARY, ScanFooter } from '../frame/chrome';
import { useScanOnPhone } from '../frame/shell';
import type { ScanMode } from '../view';

export interface ScanCameraChoice {
  id: string;
  label: string;
}

/**
 * The footer under the live camera. Barcode: Type barcode · Enter manually
 * (codes read on their own, so there is nothing to press). Nutrition label:
 * Upload photo · Enter manually, and Take photo as the one filled button. The
 * camera picker joins them only when there is more than one camera to pick.
 */
export function ScanCameraFooter({
  mode,
  disabled,
  unavailable,
  cameras,
  cameraId,
  onCamera,
  onTypeBarcode,
  onPickFile,
  onShutter,
  onEnterManually,
}: {
  mode: ScanMode;
  /** A code is being looked up or a photo read. */
  disabled: boolean;
  unavailable: boolean;
  cameras: ScanCameraChoice[];
  cameraId: string | null;
  onCamera: (id: string) => void;
  onTypeBarcode: () => void;
  onPickFile: (file: File) => void;
  onShutter: () => void;
  onEnterManually: () => void;
}) {
  const t = useTranslations('logging.scan');
  const phone = useScanOnPhone();
  const fileInput = useRef<HTMLInputElement>(null);
  // On a phone the label footer would not fit three worded buttons: the two
  // quiet ones keep their icon and name it for screen readers.
  const uploadFirst = mode === 'label' && unavailable;
  const compact = phone && mode === 'label' && !uploadFirst;
  const word = (text: string) => (
    <span className={cn(compact && 'sr-only')}>{text}</span>
  );
  const upload = (
    <button
      type="button"
      disabled={disabled}
      onClick={() => fileInput.current?.click()}
      className={uploadFirst ? SCAN_PRIMARY : SCAN_BARE}
    >
      <ImageUp />
      {word(t('library'))}
    </button>
  );

  return (
    <ScanFooter>
      <div className="-ml-3 flex min-w-0 items-center">
        {mode === 'barcode' ? (
          <button
            type="button"
            disabled={disabled}
            onClick={onTypeBarcode}
            className={SCAN_BARE}
          >
            <Keyboard />
            {t('typeBarcode')}
          </button>
        ) : (
          !uploadFirst && upload
        )}
        <button
          type="button"
          disabled={disabled}
          onClick={onEnterManually}
          className={SCAN_BARE}
        >
          <PencilLine />
          {word(t('enterManually'))}
        </button>
      </div>
      <div className="ml-auto flex items-center gap-1">
        {cameras.length > 1 && (
          <CameraPicker
            cameras={cameras}
            cameraId={cameraId}
            disabled={disabled}
            onCamera={onCamera}
          />
        )}
        {uploadFirst && upload}
        {mode === 'label' && !unavailable && (
          <button
            type="button"
            disabled={disabled}
            onClick={onShutter}
            className={SCAN_PRIMARY}
          >
            {t('shutter')}
          </button>
        )}
      </div>
      <input
        ref={fileInput}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/heic,image/heif"
        className="hidden"
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = '';
          if (file) onPickFile(file);
        }}
      />
    </ScanFooter>
  );
}

/** Which camera to use — a Mac with an iPhone nearby offers its back lens. */
function CameraPicker({
  cameras,
  cameraId,
  disabled,
  onCamera,
}: {
  cameras: ScanCameraChoice[];
  cameraId: string | null;
  disabled: boolean;
  onCamera: (id: string) => void;
}) {
  const t = useTranslations('logging.scan');
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label={t('camera')}
        disabled={disabled}
        className={cn(SCAN_BARE, 'px-2.5')}
      >
        <Camera />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-56 rounded-xl p-1.5">
        {cameras.map((camera, index) => (
          <DropdownMenuItem
            key={camera.id}
            onSelect={() => onCamera(camera.id)}
            className="gap-2.5 rounded-lg px-2.5 py-2 text-[13px]"
          >
            <Check
              className={cn(
                'size-icon-inline',
                camera.id !== cameraId && 'opacity-0'
              )}
            />
            {camera.label || t('cameraNumber', { number: index + 1 })}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
