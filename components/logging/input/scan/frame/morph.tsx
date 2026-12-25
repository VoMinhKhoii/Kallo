'use client';

import {
  createContext,
  type ReactNode,
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import { cn } from '@/lib/core/ui/cn';
import { useScanOnPhone } from './shell';

/** One column while scanning: Log weight's dialog width (`sm:max-w-md`). */
export const SCAN_NARROW = 448;
const WIDE = 880;
/** The frozen picture's share of the wide dialog. */
const PICTURE = 420;
/** The camera's and the dialog's move: 450ms on the app's ease-out. */
const SLIDE =
  'transition-[left,top,width,height,border-radius] duration-[450ms] ease-[cubic-bezier(0.22,1,0.36,1)]';

const onResize = (change: () => void) => {
  window.addEventListener('resize', change);
  return () => window.removeEventListener('resize', change);
};

/** The wide dialog's width and its picture's, kept inside the window (16px
 *  each side) as the window is resized. */
function useWideWidths() {
  const viewport = useSyncExternalStore(
    onResize,
    () => window.innerWidth,
    () => WIDE + 32
  );
  const dialog = Math.min(WIDE, viewport - 32);
  return { dialog, picture: Math.round(dialog * (PICTURE / WIDE)) };
}

interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

const SlotContext = createContext<(el: HTMLDivElement | null) => void>(
  () => {}
);

/**
 * Where the camera sits while scanning: a 4:3 hole in the column. The camera
 * itself is drawn by `ScanMorph` over it, so it can leave the hole for the
 * wide dialog's left side without being unmounted (a live camera that
 * remounts restarts).
 */
export function ScanCameraSlot({ className }: { className?: string }) {
  const register = useContext(SlotContext);
  return (
    <div
      ref={register}
      aria-hidden
      className={cn('aspect-[4/3] min-h-24 w-full rounded-xl', className)}
    />
  );
}

/**
 * The dialog's two widths and the camera moving between them. Scanning, the
 * dialog is one 448px column and the camera fills its slot. Once a scan has a
 * result (or the user edits one), the dialog widens to 880px: the frozen
 * picture slides to the left side, full height, and the result comes in on
 * the right — so what was scanned stays in view next to its numbers.
 *
 * Positions are the dialog's own (offsetLeft/Top), never the viewport's, so
 * the width animating under them cannot throw them off. On a phone there is
 * no wide form; the camera only follows its slot.
 */
export function ScanMorph({
  wide,
  camera,
  children,
}: {
  wide: boolean;
  /** The camera stage, kept mounted across every view. */
  camera: ReactNode;
  /** The view: the narrow column, or the right side when wide. */
  children: ReactNode;
}) {
  const phone = useScanOnPhone();
  const rootRef = useRef<HTMLDivElement>(null);
  const [slotEl, setSlotEl] = useState<HTMLDivElement | null>(null);
  const [slot, setSlot] = useState<Box | null>(null);
  const [rootHeight, setRootHeight] = useState(0);
  /** The narrow column's last height: the wide dialog never starts shorter. */
  const [narrowHeight, setNarrowHeight] = useState(0);
  /** Placed once: the first placement jumps, every move after it slides. */
  const [placed, setPlaced] = useState(false);
  const isWide = wide && !phone;
  const widths = useWideWidths();

  useLayoutEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const measure = () => {
      setRootHeight(root.offsetHeight);
      if (!isWide) setNarrowHeight(root.offsetHeight);
      if (slotEl) {
        setSlot({
          x: slotEl.offsetLeft,
          y: slotEl.offsetTop,
          w: slotEl.offsetWidth,
          h: slotEl.offsetHeight,
        });
      }
    };
    measure();
    // Absent only outside a browser (jsdom): one measurement is enough there.
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(measure);
    observer.observe(root);
    if (slotEl) observer.observe(slotEl);
    return () => observer.disconnect();
  }, [slotEl, isWide]);

  const target: Box | null = isWide
    ? { x: 0, y: 0, w: widths.picture, h: rootHeight }
    : slot;
  const hasTarget = target !== null;
  useEffect(() => {
    if (hasTarget && !placed) {
      // After the first placement has painted, moves start to slide.
      const frame = requestAnimationFrame(() => setPlaced(true));
      return () => cancelAnimationFrame(frame);
    }
  }, [hasTarget, placed]);
  // Shown while wide, or while the view has mounted a slot for it.
  const visible = hasTarget && (isWide || slotEl !== null);

  return (
    <SlotContext.Provider value={setSlotEl}>
      <div
        ref={rootRef}
        className={cn(
          'relative flex flex-col',
          // On a phone the sheet sets the ceiling; the content only shrinks
          // into it, so a long view scrolls above a footer that stays put.
          phone ? 'min-h-0 flex-1' : cn('max-h-[min(90dvh,46rem)]', SLIDE)
        )}
        style={{
          width: phone ? '100%' : isWide ? widths.dialog : SCAN_NARROW,
          minHeight: isWide ? narrowHeight : undefined,
        }}
      >
        <div
          key={isWide ? 'wide' : 'narrow'}
          className={cn(
            'flex min-h-0 flex-1 flex-col',
            // The result comes in once the dialog has begun to widen.
            isWide &&
              'fade-in-0 slide-in-from-right-4 animate-in fill-mode-backwards duration-[400ms] ease-[cubic-bezier(0.22,1,0.36,1)] [animation-delay:150ms]'
          )}
          // At its final width from the first frame, so it is never laid out
          // (and the camera slot never measured) at the dialog's width while
          // that width is still sliding; the card clips the overflow.
          style={
            phone
              ? undefined
              : {
                  marginLeft: isWide ? widths.picture : 0,
                  width: isWide ? widths.dialog - widths.picture : SCAN_NARROW,
                }
          }
        >
          {children}
        </div>
        <div
          className={cn('absolute overflow-hidden bg-black', placed && SLIDE)}
          style={{
            visibility: visible ? 'visible' : 'hidden',
            left: target?.x ?? 0,
            top: target?.y ?? 0,
            width: target?.w ?? 0,
            height: target?.h ?? 0,
            borderRadius: isWide ? 0 : 12,
          }}
        >
          {camera}
        </div>
      </div>
    </SlotContext.Provider>
  );
}
