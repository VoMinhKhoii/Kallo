import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';

const kDashboardLoadLimit = Duration(seconds: 15);

class DashboardLoad {
  DashboardLoad(Ref<Object?> ref) {
    ref.onDispose(_end);
  }

  bool _current = true;
  Timer? _deadline;

  bool get isCurrent => _current;

  void requireCurrent() {
    if (!_current) throw _tooSlow;
  }

  Future<T> run<T>(Future<T> Function() load) async {
    final result = Completer<T>();
    _deadline = Timer(kDashboardLoadLimit, () {
      _end();
      result.completeError(_tooSlow);
    });
    load().then(
      (value) {
        if (!result.isCompleted) result.complete(value);
      },
      onError: (Object error, StackTrace stack) {
        if (!result.isCompleted) result.completeError(error, stack);
      },
    );
    try {
      return await result.future;
    } finally {
      _deadline?.cancel();
    }
  }

  void _end() {
    _current = false;
    _deadline?.cancel();
  }

  static final _tooSlow = TimeoutException(
    'The dashboard did not load',
    kDashboardLoadLimit,
  );
}
