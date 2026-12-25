import 'dart:async';

import 'package:flutter/widgets.dart' show AppLifecycleState, WidgetsBinding;
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../../models/http/api_error.dart';

Stream<T> foregroundPoll<T>(
  Ref<Object?> ref, {
  required Duration interval,
  required Future<T> Function(bool Function() isAbandoned) read,
}) {
  final results = StreamController<T>();
  Timer? next;
  var disposed = false;
  ref.onDispose(() {
    disposed = true;
    next?.cancel();
    unawaited(results.close());
  });

  Future<void> load({required bool polling}) async {
    if (!polling || _inForeground()) {
      try {
        final result = await read(() => disposed);
        if (disposed) return;
        results.add(result);
      } catch (error, stack) {
        if (disposed) return;
        if (!polling || (error is ApiError && !error.retryable)) {
          results.addError(error, stack);
          return;
        }
      }
    }
    next = Timer(interval, () => load(polling: true));
  }

  unawaited(load(polling: false));
  return results.stream;
}

bool _inForeground() {
  final state = WidgetsBinding.instance.lifecycleState;
  return state == null || state == AppLifecycleState.resumed;
}
