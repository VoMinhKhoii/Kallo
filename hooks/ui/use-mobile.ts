import { useSyncExternalStore } from 'react';
import { MOBILE_QUERY } from '@/lib/core/ui/breakpoints';

function mobileQuery(): MediaQueryList | null {
  return typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function'
    ? window.matchMedia(MOBILE_QUERY)
    : null;
}

function subscribe(onChange: () => void) {
  const mql = mobileQuery();
  mql?.addEventListener('change', onChange);
  return () => mql?.removeEventListener('change', onChange);
}

export function useIsMobile(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => mobileQuery()?.matches ?? false,
    () => false
  );
}
