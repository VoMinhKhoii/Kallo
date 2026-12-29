import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../models/http/access_loss.dart';
import '../../../models/profile/weight.dart';
import '../../../services/auth/session_provider.dart';
import '../../../services/http/api_client.dart';
import '../../../services/http/query.dart';
import 'dashboard_cache.dart';
import 'dashboard_load.dart';
import 'dashboard_providers.dart';

final weightHistoryProvider = FutureProvider.family<
  WeightSummaryData,
  DashboardArgs
>((ref, args) async {
  requireSignedInAs(ref, args.userId);
  final api = ref.watch(apiClientProvider);
  final cache = ref.watch(dashboardCacheProvider);
  final tz = ref.watch(timezoneOffsetReaderProvider)();
  final load = DashboardLoad(ref);
  const slot = DashboardCacheSlot.weightHistory;

  final saved = await cache.takeOnce(args.userId, args.date, tz, slot: slot);
  if (saved != null) {
    try {
      final history = WeightSummaryData.fromJson(saved);
      Future.microtask(() {
        if (load.isCurrent) ref.invalidateSelf();
      });
      return history;
    } catch (_) {}
  }
  try {
    return await load.run(
      () => runWithRetry(() async {
        load.requireCurrent();
        final json = await api.get<Map<String, dynamic>>(
          '/api/v1/weight/summary?range=90d&tz=$tz',
        );
        final history = WeightSummaryData.fromJson(json);
        if (load.isCurrent) {
          unawaited(cache.save(args.userId, args.date, tz, json, slot: slot));
        }
        return history;
      }),
    );
  } catch (error) {
    if (load.isCurrent && isAccessLoss(error)) {
      unawaited(cache.clear(args.userId));
    }
    rethrow;
  }
});
