import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import 'load_gate.dart';
import 'load_swap.dart';

extension AsyncLoad<T> on AsyncValue<T> {
  AsyncValue<T>? get settled =>
      when(loading: () => null, error: (_, _) => this, data: (_) => this);

  Widget gated(Widget Function(AsyncValue<T> shown) builder) => LoadGate(
    value: settled,
    builder:
        (context, shown, {required held}) =>
            builder(shown ?? const AsyncLoading()),
  );

  LoadSwap swap({
    required Widget placeholder,
    required Widget Function(Object error, StackTrace stack) error,
    required Widget Function(T data) data,
    bool skipLoadingOnReload = false,
  }) => LoadSwap(
    placeholder: placeholder,
    child: when<Widget?>(
      skipLoadingOnReload: skipLoadingOnReload,
      loading: () => null,
      error: error,
      data: data,
    ),
  );
}
