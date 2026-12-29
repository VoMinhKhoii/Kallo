import { ApiError } from '@/lib/core/errors/client';

interface QueryReadout<T> {
  data: T | undefined;
  error: unknown;
  isError: boolean;
  isFetching: boolean;
  errorUpdateCount: number;
}

export interface KeptQueryData<T> {
  data: T | undefined;
  failed: boolean;
  retrying: boolean;
}

export function isAccessLoss(error: unknown): boolean {
  return (
    error instanceof ApiError && (error.status === 401 || error.status === 403)
  );
}

export function keepReadablePrevious<T>(
  previous: T | undefined,
  previousQuery: { state: { error: unknown } } | undefined
): T | undefined {
  return isAccessLoss(previousQuery?.state.error) ? undefined : previous;
}

export function keptQueryData<T>(query: QueryReadout<T>): KeptQueryData<T> {
  const data =
    query.isError && isAccessLoss(query.error) ? undefined : query.data;
  if (data !== undefined) return { data, failed: false, retrying: false };
  const retrying =
    query.isFetching && (query.isError || query.errorUpdateCount > 0);
  return { data, failed: query.isError || retrying, retrying };
}
