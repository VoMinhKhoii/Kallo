'use client';

import { Flashlight, Loader2 } from 'lucide-react';
import type { Ref } from 'react';
import { BARCODE_SCANNER_ELEMENT_ID } from '@/hooks/ui/use-barcode-camera-scanner';
import { cn } from '@/lib/core/ui/cn';
import type { ScanMode } from '../view';

/**
 * The camera: the live picture, or the frame a code was read in / the photo
 * being read, held so the thing scanned stays in view. The scan window is a
 * thin white outline with a light dim outside it, wide for a barcode and tall
 * for a label.
 *
 * The picture is always the same 4:3 crop, centred in whatever box
 * `ScanMorph` gives it: it fills the frame while scanning, and sits on the
 * dark left side beside a result, so a frozen frame shows exactly what the
 * user saw. Nothing is mirrored, not even a laptop's camera: the live
 * picture reads like the photo it becomes, so the pack's text never flips at
 * the snap.
 */
export function ScanCameraStage({
  mode,
  held,
  barcodeRef,
  labelVideoRef,
  problem,
  busy,
  light,
}: {
  mode: ScanMode;
  /** The frame a code was read in, or the label photo — a data/blob URL. */
  held: string | null;
  barcodeRef: Ref<HTMLDivElement>;
  labelVideoRef: Ref<HTMLVideoElement>;
  /** Why there is no picture: the camera was refused or would not start. */
  problem: string | null;
  /** "Looking up" / "Reading the label": the frame darkens, one line shows. */
  busy: string | null;
  /** The light, where the camera has one. */
  light?: { label: string; on: boolean; toggle: () => void };
}) {
  return (
    <div className="absolute inset-0 flex items-center justify-center bg-black [container-type:size]">
      <div className="relative aspect-[4/3] w-[min(100cqw,133.34cqh)] overflow-hidden">
        {mode === 'barcode' ? (
          <div
            ref={barcodeRef}
            id={BARCODE_SCANNER_ELEMENT_ID}
            className="[&_#qr-shaded-region]:hidden! absolute inset-0 [&_video]:size-full! [&_video]:object-cover"
          />
        ) : (
          <video
            ref={labelVideoRef}
            autoPlay
            muted
            playsInline
            className="absolute inset-0 size-full object-cover"
          />
        )}
        {held && (
          // eslint-disable-next-line @next/next/no-img-element -- a blob/data URL of the user's own camera frame; next/image cannot optimise it.
          <img
            src={held}
            alt=""
            className="absolute inset-0 size-full object-cover"
          />
        )}
        {!held && problem && (
          <p className="absolute inset-x-8 top-1/2 -translate-y-1/2 text-center text-[14px] text-white leading-5">
            {problem}
          </p>
        )}
        {!problem && (
          <div
            aria-hidden
            className={cn(
              'pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 rounded-[14px] border-[1.5px] border-white shadow-[0_0_0_100vmax_rgba(0,0,0,0.22)] transition-[width,height,border-color] duration-300',
              mode === 'barcode'
                ? 'aspect-[1.9] w-[64%] max-w-[300px]'
                : 'aspect-[0.72] h-[78%]',
              held && 'border-white/70'
            )}
          />
        )}
        {busy && (
          <>
            <div className="absolute inset-0 bg-black/35" />
            <p
              role="status"
              aria-live="polite"
              className="absolute inset-x-0 bottom-5 flex items-center justify-center gap-2 text-[14px] text-white"
            >
              <Loader2 className="size-icon-inline animate-spin" />
              {busy}
            </p>
          </>
        )}
        {light && !held && (
          <button
            type="button"
            aria-label={light.label}
            aria-pressed={light.on}
            onClick={light.toggle}
            className={cn(
              'absolute top-3 right-3 flex size-8 items-center justify-center rounded-lg transition-colors',
              light.on
                ? 'bg-white text-kallo-ink-fixed'
                : 'bg-black/40 text-white hover:bg-black/55'
            )}
          >
            <Flashlight className="size-icon-inline" strokeWidth={1.75} />
          </button>
        )}
      </div>
    </div>
  );
}
