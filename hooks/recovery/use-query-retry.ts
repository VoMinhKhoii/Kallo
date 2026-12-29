'use client';

interface RetryableQuery {
  isError: boolean;
  isPending: boolean;
  isFetching: boolean;
  isPaused: boolean;
  isPlaceholderData: boolean;
  errorUpdateCount: number;
  refetch: (options: { cancelRefetch: boolean }) => Promise<unknown>;
}

export function useQueryRetry(query: RetryableQuery) {
  const unanswered = query.isPending || query.isPlaceholderData;
  const failed = query.isError || (unanswered && query.errorUpdateCount > 0);
  const retrying = failed && (query.isFetching || query.isPaused);

  return {
    failed,
    retrying,
    retry: () => {
      if (!retrying) void query.refetch({ cancelRefetch: false });
    },
  };
}
