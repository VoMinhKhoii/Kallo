import 'package:flutter_riverpod/flutter_riverpod.dart';

import 'today_widget_snapshot.dart' show TodayWidgetMeal;

typedef TodayWidgetReading =
    ({
      List<TodayWidgetMeal> meals,
      DateTime landedAt,
      DateTime syncedAt,
      bool fetched,
    });

class TodayWidgetCopy<T extends Object> {
  TodayWidgetCopy({required this.mealsOf, this.isLocalEdit = _neverLocal});

  final List<TodayWidgetMeal> Function(T day) mealsOf;
  final bool Function(T before, T after) isLocalEdit;

  T? _taken;
  DateTime? _syncedAt;
  T? _landed;
  DateTime? _landedAt;
  AsyncValue<T>? _failure;

  void land(AsyncValue<T> next, DateTime at) {
    final value = _settled(next);
    if (value == null || identical(value, _landed)) return;
    _landed = value;
    _landedAt = at;
  }

  bool takeFailure(AsyncValue<T> current) {
    if (!current.hasError || current.isLoading) return false;
    if (identical(current, _failure)) return false;
    _failure = current;
    return true;
  }

  TodayWidgetReading? take(AsyncValue<T> current, DateTime now) {
    final value = _settled(current);
    final before = _taken;
    if (value == null || identical(value, before)) return null;
    final landedAt = identical(value, _landed) ? _landedAt! : now;
    final fetched = before == null || !isLocalEdit(before, value);
    final syncedAt = fetched ? landedAt : _syncedAt!;
    _taken = value;
    _syncedAt = syncedAt;
    return (
      meals: mealsOf(value),
      landedAt: landedAt,
      syncedAt: syncedAt,
      fetched: fetched,
    );
  }

  static T? _settled<T extends Object>(AsyncValue<T> value) =>
      value.isLoading || value.hasError ? null : value.valueOrNull;

  static bool _neverLocal(Object before, Object after) => false;
}
