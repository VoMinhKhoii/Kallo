import 'dart:async';

import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../services/auth/session_provider.dart';
import '../../../services/health/health_writes.dart';
import '../data/health_providers.dart';

class HealthSyncListener extends ConsumerStatefulWidget {
  const HealthSyncListener({required this.child, super.key});

  final Widget child;

  @override
  ConsumerState<HealthSyncListener> createState() => _HealthSyncListenerState();
}

class _HealthSyncListenerState extends ConsumerState<HealthSyncListener>
    with WidgetsBindingObserver {
  late final StreamSubscription<HealthWrite> _writes;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    _writes = HealthWrites.stream.listen((write) {
      final userId = ref.read(signedInUserIdProvider);
      if (userId == null) return;
      unawaited(
        ref.read(healthSyncProvider).afterWrite(userId, write.kind, write.date),
      );
    });
    ref.listenManual(
      signedInUserIdProvider,
      (_, userId) => _catchUp(userId),
      fireImmediately: true,
    );
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    unawaited(_writes.cancel());
    super.dispose();
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (state == AppLifecycleState.resumed) {
      _catchUp(ref.read(signedInUserIdProvider));
    }
  }

  @override
  Widget build(BuildContext context) => widget.child;

  void _catchUp(String? userId) {
    if (userId == null) return;
    unawaited(ref.read(healthSyncProvider).catchUp(userId));
  }
}
