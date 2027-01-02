import 'dart:async';

import 'package:flutter/foundation.dart';

import '../../shared/logic/display_format.dart' show todayDateString;
import 'health_api.dart';
import 'health_channel.dart';
import 'health_models.dart';
import 'health_settings_store.dart';

const Duration kHealthCatchUpInterval = Duration(minutes: 5);
const int kHealthRecentDays = 7;
const int kHealthFirstDays = 30;
const Duration kHealthWeightHistory = Duration(days: 365);
const int kHealthRemovalBatch = 400;

class HealthSync {
  HealthSync({
    required HealthChannel channel,
    required HealthApi api,
    required HealthSettingsStore store,
    required this.signedInUserId,
    this.now = DateTime.now,
  }) : _channel = channel,
       _api = api,
       _store = store;

  final HealthChannel _channel;
  final HealthApi _api;
  final HealthSettingsStore _store;
  final String? Function() signedInUserId;
  void Function(String userId)? onWeightsImported;
  final DateTime Function() now;

  Future<void> _queue = Future.value();
  ({String userId, DateTime at})? _caughtUp;

  @visibleForTesting
  Future<void> get idle => _queue;

  Future<void> catchUp(String userId) {
    final last = _caughtUp;
    if (last != null &&
        last.userId == userId &&
        now().difference(last.at) < kHealthCatchUpInterval) {
      return _queue;
    }
    _caughtUp = (userId: userId, at: now());
    return _sync(userId, HealthKind.values);
  }

  Future<void> afterWrite(String userId, HealthKind kind, String date) {
    final day = DateTime.parse(date);
    return _enqueue(() => _run(userId, kind, day, day));
  }

  Future<void> turnOn(String userId, HealthKind kind) async {
    await _store.update(userId, (s) => s.withKind(kind, enabled: true));
    unawaited(_sync(userId, [kind]));
  }

  Future<void> turnOff(String userId, HealthKind kind) =>
      _store.update(userId, (s) => s.withKind(kind, enabled: false));

  Future<void> _sync(String userId, List<HealthKind> kinds) {
    final today = now();
    return _enqueue(() async {
      final owed = (await _store.load(userId)).owed;
      for (final kind in kinds) {
        final isFirst = owed.contains(kind);
        final days = isFirst ? kHealthFirstDays : kHealthRecentDays;
        final sent = await _run(
          userId,
          kind,
          DateTime(today.year, today.month, today.day - (days - 1)),
          DateTime(today.year, today.month, today.day),
        );
        if (isFirst && sent) {
          await _store.update(userId, (s) => s.withFirstWindowSent(kind));
        }
      }
    });
  }

  Future<void> _enqueue(Future<void> Function() work) =>
      _queue = _queue.then((_) async {
        try {
          await work();
        } catch (error) {
          debugPrint('health sync failed: ${error.runtimeType}');
        }
      });

  Future<bool> _run(
    String userId,
    HealthKind kind,
    DateTime first,
    DateTime last,
  ) async {
    if (!(await _store.load(userId)).on.contains(kind)) return false;
    final access = await _channel.access();
    final steps = <Future<void> Function()>[
      if (kind == HealthKind.meals && access.meals.mayUse)
        () => _sendMeals(userId, first, last),
      if (kind == HealthKind.weight && access.weightIn.mayUse)
        () => _bringWeights(userId),
      if (kind == HealthKind.weight && access.weightOut.mayUse)
        () => _sendWeights(userId, first, last),
      if (kind == HealthKind.steps && access.steps.mayUse)
        () => _recordSteps(userId, first, last),
    ];
    var sent = switch (kind) {
      HealthKind.meals => access.meals.mayUse,
      HealthKind.weight => access.weightOut.mayUse,
      HealthKind.steps => access.steps.mayUse,
    };
    for (final step in steps) {
      try {
        await step();
      } catch (error) {
        sent = false;
        if (error is! _Stopped) {
          debugPrint('health sync step failed: ${error.runtimeType}');
        }
      }
    }
    return sent;
  }

  Future<void> _sendMeals(String userId, DateTime first, DateTime last) async {
    Future<T> go<T>(Future<T> Function() call) =>
        _ifStillWanted(userId, HealthKind.meals, call);
    final to = _dayAfter(last);
    final meals = await go(() => _api.meals(first, to));
    final written = await go(() => _channel.ownMeals(first, to));
    final prefix = _prefix(userId, 'meal');
    final wanted = {
      for (final meal in meals)
        if (meal.nutrients.isNotEmpty) '$prefix${meal.id}': meal,
    };
    final gone = [
      for (final id in written.keys)
        if (id.startsWith(prefix) && !wanted.containsKey(id)) id,
    ];
    final changed = {
      for (final MapEntry(key: id, value: meal) in wanted.entries)
        if ((written[id] ?? -1) < meal.version) id: meal,
    };
    if (gone.isNotEmpty) await go(() => _channel.deleteMeals(gone));
    if (changed.isNotEmpty) await go(() => _channel.saveMeals(changed));
  }

  Future<void> _sendWeights(
    String userId,
    DateTime first,
    DateTime last,
  ) async {
    Future<T> go<T>(Future<T> Function() call) =>
        _ifStillWanted(userId, HealthKind.weight, call);
    final from = todayDateString(first);
    final to = todayDateString(last);
    final typed = await go(() => _api.typedWeights(from, to));
    final written = await go(() => _channel.ownWeights(first, _dayAfter(last)));
    final prefix = _prefix(userId, 'weight');
    final wanted = {for (final entry in typed) '$prefix${entry.date}': entry};
    bool asked(String id) =>
        id.startsWith(prefix) &&
        id.compareTo('$prefix$from') >= 0 &&
        id.compareTo('$prefix$to') <= 0;
    final gone = [
      for (final id in written.keys)
        if (asked(id) && !wanted.containsKey(id)) id,
    ];
    final changed = [
      for (final MapEntry(key: id, value: entry) in wanted.entries)
        if (((written[id] ?? 0) - entry.kg).abs() > 0.005)
          (
            id: id,
            version: now().millisecondsSinceEpoch,
            at: _weighedAt(entry.date),
            kg: entry.kg,
          ),
    ];
    if (gone.isNotEmpty) await go(() => _channel.deleteWeights(gone));
    if (changed.isNotEmpty) await go(() => _channel.saveWeights(changed));
  }

  Future<void> _bringWeights(String userId) async {
    Future<T> go<T>(Future<T> Function() call) =>
        _ifStillWanted(userId, HealthKind.weight, call);
    final current = now();
    final since = current.subtract(kHealthWeightHistory);
    final cursor = (await _store.load(userId)).weightCursor;
    final changes = await go(
      () => _channel.weights(since: since, cursor: cursor),
    );
    if (cursor == null && changes.readings.isEmpty) return;
    final deleted = changes.deleted;
    var removed = 0;
    for (var i = 0; i < deleted.length; i += kHealthRemovalBatch) {
      final ids = deleted.skip(i).take(kHealthRemovalBatch).toList();
      removed += await go(() => _api.removeWeights(ids));
    }
    if (removed > 0) onWeightsImported?.call(userId);
    final found =
        deleted.isEmpty
            ? changes
            : await go(() => _channel.weights(since: since, cursor: null));
    final latest = <String, WeightReading>{};
    for (final reading in found.readings) {
      if (reading.kg < 30 || reading.kg > 300) continue;
      final day = todayDateString(reading.at);
      final isLater = day.compareTo(todayDateString(current)) > 0;
      if (isLater || reading.at.isBefore(since)) continue;
      final kept = latest[day];
      if (kept == null || reading.at.isAfter(kept.at)) latest[day] = reading;
    }
    if (latest.isNotEmpty && await go(() => _api.importWeights(latest)) > 0) {
      onWeightsImported?.call(userId);
    }
    await _store.update(userId, (s) => s.withCursor(changes.cursor));
  }

  Future<void> _recordSteps(
    String userId,
    DateTime first,
    DateTime last,
  ) async {
    Future<T> go<T>(Future<T> Function() call) =>
        _ifStillWanted(userId, HealthKind.steps, call);
    final days = await go(
      () => _channel.steps(todayDateString(first), todayDateString(last)),
    );
    if (days.isNotEmpty) await go(() => _api.recordSteps(days));
  }

  Future<T> _ifStillWanted<T>(
    String userId,
    HealthKind kind,
    Future<T> Function() call,
  ) async {
    final wanted = (await _store.load(userId)).on.contains(kind);
    if (!wanted || signedInUserId() != userId) throw const _Stopped();
    return call();
  }

  DateTime _weighedAt(String date) {
    final day = DateTime.parse(date);
    final noon = DateTime(day.year, day.month, day.day, 12);
    final current = now();
    return noon.isAfter(current) ? current : noon;
  }

  static DateTime _dayAfter(DateTime day) =>
      DateTime(day.year, day.month, day.day + 1);

  static String _prefix(String userId, String kind) =>
      'kallo:${userId.substring(0, 8)}:$kind:';
}

class _Stopped implements Exception {
  const _Stopped();
}
