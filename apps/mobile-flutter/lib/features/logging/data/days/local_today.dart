import 'dart:async';

import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../../services/http/query_cache.dart';
import '../logging_keys.dart';

final localTodayProvider = Provider.autoDispose<String>((ref) {
  final now = ref.watch(queryNowProvider)();
  final nextDay = DateTime(now.year, now.month, now.day + 1);
  final midnight = Timer(nextDay.difference(now), ref.invalidateSelf);
  final lifecycle = AppLifecycleListener(onResume: ref.invalidateSelf);
  ref.onDispose(() {
    midnight.cancel();
    lifecycle.dispose();
  });
  return todayDateString(now);
});
