'use client';

import { createElement, type RefObject, useEffect, useRef } from 'react';
import { toast } from 'sonner';

const TOUCH_LAYOUT_QUERY = '(max-width: 1023.98px), (pointer: coarse)';

const TOAST = { width: 356, height: 64, inset: 24, gap: 8 } as const;

export const UNCONFIRMED_TOAST_ID = 'scan-save-unconfirmed';

export function toastClearsDialog(
  dialog: { right: number; bottom: number },
  viewport: { width: number; height: number }
): boolean {
  const toastLeft = viewport.width - TOAST.inset - TOAST.width - TOAST.gap;
  const toastTop = viewport.height - TOAST.inset - TOAST.height - TOAST.gap;
  return dialog.right <= toastLeft || dialog.bottom <= toastTop;
}

function desktopToasts(): boolean {
  return (
    typeof window.matchMedia === 'function' &&
    !window.matchMedia(TOUCH_LAYOUT_QUERY).matches
  );
}

export function useUnconfirmedSaveToast(
  dialogRef: RefObject<HTMLElement | null>,
  count: number,
  message: string
) {
  const shownRef = useRef(count);

  useEffect(() => {
    if (count === shownRef.current) return;
    shownRef.current = count;
    const dialog = dialogRef.current;
    if (!dialog || !desktopToasts()) return;
    const fits = toastClearsDialog(dialog.getBoundingClientRect(), {
      width: window.innerWidth,
      height: window.innerHeight,
    });
    if (!fits) return;
    toast.error(createElement('span', { 'aria-hidden': true }, message), {
      id: UNCONFIRMED_TOAST_ID,
    });
  }, [count, dialogRef, message]);
}
