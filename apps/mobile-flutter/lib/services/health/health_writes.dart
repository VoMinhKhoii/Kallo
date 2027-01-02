import 'dart:async';

import '../../shared/logic/display_format.dart' show todayDateString;
import 'health_models.dart';

typedef HealthWrite = ({HealthKind kind, String date});

abstract final class HealthWrites {
  static final _controller = StreamController<HealthWrite>.broadcast();

  static Stream<HealthWrite> get stream => _controller.stream;

  static void meal(String date) =>
      _controller.add((kind: HealthKind.meals, date: date));

  static void mealAt(String loggedAt) =>
      meal(todayDateString(DateTime.parse(loggedAt).toLocal()));

  static void weight(String date) =>
      _controller.add((kind: HealthKind.weight, date: date));
}
