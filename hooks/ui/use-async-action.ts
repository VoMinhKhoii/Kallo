'use client';

import { useCallback, useRef, useState } from 'react';
import { toast } from 'sonner';

interface RunOptions<Key> {
  key?: Key;
  logLabel: string;
  errorMessage: string;
  keepPendingOnSuccess?: boolean;
}

export function useKeyedAction<Key extends string>() {
  const pendingRef = useRef<Key | null>(null);
  const [pendingKey, setPendingKey] = useState<Key | null>(null);

  const run = useCallback(
    async (
      key: Key,
      action: () => Promise<void>,
      keepPendingOnSuccess = false
    ) => {
      if (pendingRef.current !== null) return false;
      pendingRef.current = key;
      setPendingKey(key);
      let keepPending = false;
      try {
        await action();
        keepPending = keepPendingOnSuccess;
      } finally {
        if (!keepPending) {
          pendingRef.current = null;
          setPendingKey(null);
        }
      }
      return true;
    },
    []
  );

  return { pendingKey, isLocked: pendingKey !== null, run };
}

export function useAsyncAction<Key extends string = never>() {
  const {
    run: execute,
    pendingKey,
    isLocked,
  } = useKeyedAction<Key | 'submit'>();

  const run = useCallback(
    async (action: () => Promise<void>, opts: RunOptions<Key>) => {
      try {
        await execute(opts.key ?? 'submit', action, opts.keepPendingOnSuccess);
      } catch (error) {
        console.error(
          opts.logLabel,
          error instanceof Error ? error.message : String(error)
        );
        toast.error(opts.errorMessage);
      }
    },
    [execute]
  );

  return { pending: isLocked, pendingKey, run };
}
