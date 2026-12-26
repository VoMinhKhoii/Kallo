import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../services/http/api_client.dart';
import 'dashboard_cache.dart';
import 'dashboard_providers.dart';

final skippedDaysProvider = StateProvider.family<Set<String>, String>(
  (ref, userId) => const {},
);

Future<bool> skipDay(
  ProviderContainer scope, {
  required DashboardArgs args,
  required String date,
}) async {
  final skipped = scope.read(skippedDaysProvider(args.userId).notifier);
  final before = scope.read(skippedDaysProvider(args.userId));
  skipped.update((days) => {...days, date});
  try {
    await scope.read(apiClientProvider).post<Map<String, dynamic>>(
      '/api/v1/logging/day/skip',
      {
        'date': date,
        'timezoneOffset': scope.read(timezoneOffsetReaderProvider)(),
      },
    );
  } catch (_) {
    if (!before.contains(date)) {
      skipped.update((days) => {...days}..remove(date));
    }
    return false;
  }
  DashboardCache.forget(args.userId);
  scope.invalidate(dashboardBundleProvider(args));
  if (isOlderThanHome(date)) scope.invalidate(olderDaysProvider);
  return true;
}
