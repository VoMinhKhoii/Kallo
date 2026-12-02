'use client';

import { useCallback, useRef, useState } from 'react';
import { toast } from 'sonner';

interface RunOptions {
  logLabel: string;
  errorMessage: string;
  keepPendingOnSuccess?: boolean;
}

export function useAsyncAction() {
  const [pending, setPending] = useState(false);
  const pendingRef = useRef(false);

  const run = useCallback(
    async (action: () => Promise<void>, opts: RunOptions) => {
      if (pendingRef.current) return;
      pendingRef.current = true;
      setPending(true);
      try {
        await action();
        if (!opts.keepPendingOnSuccess) {
          pendingRef.current = false;
          setPending(false);
        }
      } catch (error) {
        console.error(
          opts.logLabel,
          error instanceof Error ? error.message : String(error)
        );
        toast.error(opts.errorMessage);
        pendingRef.current = false;
        setPending(false);
      }
    },
    []
  );

  return { pending, run };
}
