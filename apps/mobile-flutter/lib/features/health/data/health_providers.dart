import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../services/auth/session_provider.dart';
import '../../../services/health/health_channel.dart';
import '../../../services/health/health_models.dart';
import '../../../shared/logic/display_format.dart' show todayDateString;
import '../../dashboard/data/dashboard_cache.dart';
import '../../dashboard/data/dashboard_providers.dart';
import '../../dashboard/data/weight_history_provider.dart';
import '../../nutrition/providers/nutrition_overview_provider.dart';
import 'health_api.dart';
import 'health_settings_store.dart';
import '../logic/health_sync.dart';

final healthSyncProvider = Provider<HealthSync>(
  (ref) => HealthSync(
    channel: ref.watch(healthChannelProvider),
    api: ref.watch(healthApiProvider),
    store: ref.watch(healthSettingsStoreProvider),
    signedInUserId: () => ref.read(signedInUserIdProvider),
    onWeightsImported: (userId) {
      DashboardCache.forget(userId);
      ref.invalidate(dashboardBundleProvider);
      ref.invalidate(weightHistoryProvider);
      ref.invalidate(olderDaysProvider);
      ref.invalidate(nutritionOverviewProvider);
    },
  ),
);

final healthAvailabilityProvider =
    FutureProvider.autoDispose<HealthAvailability>(
      (ref) => ref.watch(healthChannelProvider).availability(),
    );

typedef HealthStatus = ({Set<HealthKind> on, int? stepsToday});

final healthStatusProvider = FutureProvider.autoDispose<HealthStatus>((
  ref,
) async {
  final channel = ref.watch(healthChannelProvider);
  final userId = ref.watch(signedInUserIdProvider);
  if (userId == null) return (on: const <HealthKind>{}, stepsToday: null);
  final settings = await ref.watch(healthSettingsStoreProvider).load(userId);
  final access = await channel.access();
  final on = {
    for (final kind in settings.on)
      if (access.allows(kind)) kind,
  };
  if (!on.contains(HealthKind.steps)) return (on: on, stepsToday: null);
  final today = todayDateString();
  final days = await channel.steps(today, today);
  return (on: on, stepsToday: days.isEmpty ? null : days.single.steps);
});
