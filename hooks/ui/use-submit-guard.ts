'use client';

import { useCallback, useRef } from 'react';

export function useSubmitGuard() {
  const isSubmittingRef = useRef(false);

  const guard = useCallback(
    async <T>(fn: () => Promise<T>): Promise<T | undefined> => {
      if (isSubmittingRef.current) return undefined;
      isSubmittingRef.current = true;
      try {
        return await fn();
      } finally {
        isSubmittingRef.current = false;
      }
    },
    []
  );

  const isSubmitting = useCallback(() => isSubmittingRef.current, []);

  return { guard, isSubmitting };
}
