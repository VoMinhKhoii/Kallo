import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../shared/logic/display_format.dart' show todayDateString;
import '../auth/session_provider.dart';
import 'health_api.dart';
import 'health_channel.dart';
import 'health_models.dart';
import 'health_settings_store.dart';
import 'health_sync.dart';

final healthSyncProvider = Provider<HealthSync>(
  (ref) => HealthSync(
    channel: ref.watch(healthChannelProvider),
    api: ref.watch(healthApiProvider),
    store: ref.watch(healthSettingsStoreProvider),
    signedInUserId: () => ref.read(signedInUserIdProvider),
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
