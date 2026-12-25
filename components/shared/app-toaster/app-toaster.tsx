'use client';

import { useSyncExternalStore } from 'react';
import { Toaster } from '@/components/ui/sonner';

const TOUCH_LAYOUT_QUERY = '(max-width: 1023.98px), (pointer: coarse)';

const TOP_OFFSET = 'calc(env(safe-area-inset-top) + 12px)';

function touchLayoutQuery(): MediaQueryList | null {
  return typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function'
    ? window.matchMedia(TOUCH_LAYOUT_QUERY)
    : null;
}

function subscribe(onChange: () => void) {
  const mql = touchLayoutQuery();
  mql?.addEventListener('change', onChange);
  return () => mql?.removeEventListener('change', onChange);
}

export function AppToaster() {
  const touchLayout = useSyncExternalStore(
    subscribe,
    () => touchLayoutQuery()?.matches ?? false,
    () => false
  );

  return (
    <Toaster
      expand
      position={touchLayout ? 'top-center' : 'bottom-right'}
      offset={
        touchLayout
          ? { top: TOP_OFFSET }
          : { bottom: 'var(--kallo-toast-bottom, 24px)' }
      }
      mobileOffset={{ top: TOP_OFFSET }}
    />
  );
}
