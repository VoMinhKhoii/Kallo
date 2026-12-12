/// Caching / staleness conventions mirroring the web TanStack Query client
/// (`components/providers/query-provider.tsx`).
library;

import '../../models/http/api_error.dart';

/// react-query `staleTime: 60_000`. Data is considered fresh for this long;
/// feature providers should avoid refetching within the window.
const Duration kQueryStaleTime = Duration(milliseconds: 60_000);

/// Retry policy mirroring the RN client.
///
/// Non-retryable [ApiError]s (401 NOT_AUTHENTICATED, 400 VALIDATION_FAILED,
/// 404 PROFILE_NOT_FOUND) surface immediately. Network/transport errors (not
/// [ApiError]) retry up to twice. Returns whether another attempt should run.
///
/// `failureCount` is the number of attempts ALREADY failed (0 before the first
/// retry), matching react-query's `(failureCount, error)` semantics.
bool shouldRetryQuery(int failureCount, Object error) {
  if (error is ApiError) {
    return error.retryable && failureCount < 2;
  }
  return failureCount < 2;
}

/// Run [task], retrying per [shouldRetryQuery]. Use in feature
/// `FutureProvider`/`AsyncNotifier` bodies to replicate react-query's retry
/// loop. The last error is rethrown once retries are exhausted.
Future<T> runWithRetry<T>(Future<T> Function() task) async {
  var failureCount = 0;
  while (true) {
    try {
      return await task();
    } catch (error) {
      if (!shouldRetryQuery(failureCount, error)) rethrow;
      failureCount += 1;
    }
  }
}
