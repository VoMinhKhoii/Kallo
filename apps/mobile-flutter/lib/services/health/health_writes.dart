import 'dart:async';

import 'health_models.dart';

typedef HealthWrite = ({HealthKind kind, String? date});

abstract final class HealthWrites {
  static final _controller = StreamController<HealthWrite>.broadcast();

  static Stream<HealthWrite> get stream => _controller.stream;

  static void meal([String? date]) =>
      _controller.add((kind: HealthKind.meals, date: date));

  static void weight(String date) =>
      _controller.add((kind: HealthKind.weight, date: date));
}
