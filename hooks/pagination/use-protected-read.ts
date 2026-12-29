'use client';

import { type QueryKey, useQueryClient } from '@tanstack/react-query';
import { isAccessRefused } from '@/lib/core/errors/access-refusal';

const DEFAULT_RETRIES = 3;

export interface ProtectedRead {
  read: <T>(fetch: () => Promise<T>) => Promise<T>;
  retry: (failureCount: number, error: Error) => boolean;
}

export function useProtectedRead(
  queryKey: QueryKey,
  sharedAccessKey?: QueryKey
): ProtectedRead {
  const queryClient = useQueryClient();

  const drop = (key: QueryKey, error: unknown) => {
    const query = queryClient.getQueryCache().find({ queryKey: key });
    query?.setState({
      data: undefined,
      dataUpdatedAt: 0,
      error: error as Error,
      errorUpdateCount: query.state.errorUpdateCount + 1,
      errorUpdatedAt: Date.now(),
      status: 'error',
    });
  };

  return {
    read: async (fetch) => {
      try {
        const result = await fetch();
        if (sharedAccessKey) {
          void queryClient.invalidateQueries({
            queryKey: sharedAccessKey,
            exact: true,
            predicate: ({ state }) =>
              state.status === 'error' && isAccessRefused(state.error),
          });
        }
        return result;
      } catch (error) {
        if (isAccessRefused(error)) {
          drop(queryKey, error);
          if (sharedAccessKey) {
            void queryClient.cancelQueries({
              queryKey: sharedAccessKey,
              exact: true,
            });
            drop(sharedAccessKey, error);
          }
        }
        throw error;
      }
    },
    retry: (failureCount, error) => {
      if (isAccessRefused(error)) return false;
      const { retry = DEFAULT_RETRIES } = queryClient.defaultQueryOptions({
        queryKey,
      });
      if (typeof retry === 'function') return retry(failureCount, error);
      return typeof retry === 'number' ? failureCount < retry : retry;
    },
  };
}
