'use client';

import { useState } from 'react';
import {
  type KeptQueryData,
  keptQueryData,
} from '@/lib/core/errors/kept-query-data';

interface ReadableQuery<T> {
  data: T | undefined;
  error: unknown;
  isError: boolean;
  isFetching: boolean;
  isPaused: boolean;
  isPlaceholderData: boolean;
  errorUpdateCount: number;
  refetch: (options: { cancelRefetch: boolean }) => Promise<unknown>;
}

export interface KeptRead<T> extends KeptQueryData<T> {
  retry: () => void;
}

export function useKeptRead<T>(
  query: ReadableQuery<T>,
  readKey: string
): KeptRead<T> {
  const [pressedKey, setPressedKey] = useState<string | null>(null);
  const pressed = pressedKey === readKey;
  const unanswered = query.errorUpdateCount > 0 || query.isPaused;
  const kept = keptQueryData({
    data: query.isPlaceholderData && unanswered ? undefined : query.data,
    error: query.error,
    isError: query.isError,
    isFetching: query.isFetching,
    errorUpdateCount: query.errorUpdateCount,
  });
  const stalled = kept.data === undefined && (query.isPaused || pressed);

  return {
    data: kept.data,
    failed: kept.failed || stalled,
    retrying: kept.retrying || pressed,
    retry: () => {
      setPressedKey(readKey);
      void query
        .refetch({ cancelRefetch: false })
        .finally(() =>
          setPressedKey((current) => (current === readKey ? null : current))
        );
    },
  };
}
