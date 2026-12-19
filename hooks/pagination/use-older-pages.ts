'use client';

import type { InfiniteQueryObserverResult } from '@tanstack/react-query';
import { useCallback, useRef, useState } from 'react';
import { isAccessRefused } from '@/lib/core/errors/access-refusal';

type OlderPagesQuery = Pick<
  InfiniteQueryObserverResult<unknown, Error>,
  | 'data'
  | 'error'
  | 'errorUpdateCount'
  | 'failureCount'
  | 'fetchNextPage'
  | 'fetchStatus'
  | 'hasNextPage'
  | 'isError'
  | 'isFetchingNextPage'
  | 'isFetchNextPageError'
  | 'isSuccess'
>;

export type OlderPagesStatus = 'idle' | 'loading' | 'failed';

export interface OlderPages {
  status: OlderPagesStatus;
  canAutoLoad: boolean;
  isFeedError: boolean;
  loadOlder: () => void;
  retry: () => void;
}

interface Failure {
  scope: string;
  accessLost: boolean;
}

export function useOlderPages(
  query: OlderPagesQuery,
  scope: string
): OlderPages {
  const [failure, setFailure] = useState<Failure | null>(null);
  const [busyScope, setBusyScope] = useState<string | null>(null);
  const busyRef = useRef<string | null>(null);

  const fetchedCleanly =
    query.isSuccess && query.failureCount === 0 && query.fetchStatus === 'idle';
  const refused = query.isError && isAccessRefused(query.error);
  const scoped = failure?.scope === scope ? failure : null;
  if (refused && !scoped?.accessLost) setFailure({ scope, accessLost: true });
  if (scoped && fetchedCleanly) setFailure(null);

  const { fetchNextPage } = query;
  const load = useCallback(async () => {
    if (busyRef.current === scope) return;
    busyRef.current = scope;
    setBusyScope(scope);
    try {
      const result = await fetchNextPage({ cancelRefetch: false });
      const failed = result.isFetchNextPageError;
      const accessLost = failed && isAccessRefused(result.error);
      setFailure((previous) => {
        if (failed) {
          if (previous && previous.scope !== scope) return previous;
          return {
            scope,
            accessLost: accessLost || previous?.accessLost === true,
          };
        }
        return previous?.scope === scope ? null : previous;
      });
    } finally {
      if (busyRef.current === scope) busyRef.current = null;
      setBusyScope((current) => (current === scope ? null : current));
    }
  }, [fetchNextPage, scope]);

  const olderFailed = scoped !== null || query.isFetchNextPageError;
  const neverLoaded =
    query.data === undefined && (query.isError || query.errorUpdateCount > 0);
  const busy = busyScope === scope || query.isFetchingNextPage;
  const status: OlderPagesStatus = busy
    ? 'loading'
    : olderFailed
      ? 'failed'
      : 'idle';
  const canAutoLoad =
    status === 'idle' && query.hasNextPage && query.fetchStatus === 'idle';

  const loadOlder = useCallback(() => {
    if (canAutoLoad) void load();
  }, [canAutoLoad, load]);
  const retry = useCallback(() => {
    if (status === 'failed') void load();
  }, [status, load]);

  return {
    status,
    canAutoLoad,
    isFeedError: neverLoaded || refused || scoped?.accessLost === true,
    loadOlder,
    retry,
  };
}
