import { useSyncExternalStore } from 'react';

export const TOUCH_SHEET_QUERY = '(max-width: 1023.98px), (pointer: coarse)';

function touchSheetQuery(): MediaQueryList | null {
  return typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function'
    ? window.matchMedia(TOUCH_SHEET_QUERY)
    : null;
}

function subscribe(onChange: () => void) {
  const mql = touchSheetQuery();
  mql?.addEventListener('change', onChange);
  return () => mql?.removeEventListener('change', onChange);
}

export function useTouchSheet(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => touchSheetQuery()?.matches ?? false,
    () => false
  );
}
