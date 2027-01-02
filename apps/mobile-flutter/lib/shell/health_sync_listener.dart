import 'dart:async';

import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../features/dashboard/data/dashboard_cache.dart';
import '../features/dashboard/data/dashboard_providers.dart';
import '../features/dashboard/data/weight_history_provider.dart';
import '../features/nutrition/providers/nutrition_overview_provider.dart';
import '../features/onboarding/providers/onboarding_providers.dart'
    show profileProvider;
import '../services/auth/session_provider.dart';
import '../services/health/health_providers.dart';
import '../services/health/health_sync.dart';
import '../services/health/health_writes.dart';

class HealthSyncListener extends ConsumerStatefulWidget {
  const HealthSyncListener({required this.child, super.key});

  final Widget child;

  @override
  ConsumerState<HealthSyncListener> createState() => _HealthSyncListenerState();
}

class _HealthSyncListenerState extends ConsumerState<HealthSyncListener>
    with WidgetsBindingObserver {
  late final HealthSync _sync = ref.read(healthSyncProvider);
  late final StreamSubscription<HealthWrite> _writes;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    _writes = HealthWrites.stream.listen((write) {
      final userId = ref.read(signedInUserIdProvider);
      if (userId == null) return;
      unawaited(_sync.afterWrite(userId, write.kind, write.date));
    });
    _sync.onWeightsImported = _refreshWeights;
    ref.listenManual(
      signedInUserIdProvider,
      (_, userId) => _catchUp(userId),
      fireImmediately: true,
    );
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    _sync.onWeightsImported = null;
    unawaited(_writes.cancel());
    super.dispose();
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (state != AppLifecycleState.resumed) return;
    ref.invalidate(healthAvailabilityProvider);
    ref.invalidate(healthStatusProvider);
    _catchUp(ref.read(signedInUserIdProvider));
  }

  @override
  Widget build(BuildContext context) => widget.child;

  void _catchUp(String? userId) {
    if (userId == null) return;
    unawaited(_sync.catchUp(userId));
  }

  void _refreshWeights(String userId) {
    DashboardCache.forget(userId);
    ref.invalidate(dashboardBundleProvider);
    ref.invalidate(weightHistoryProvider);
    ref.invalidate(olderDaysProvider);
    ref.invalidate(nutritionOverviewProvider);
    ref.invalidate(profileProvider);
  }
}
