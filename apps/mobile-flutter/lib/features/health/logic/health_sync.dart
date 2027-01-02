import 'dart:async';

import 'package:flutter/foundation.dart';

import '../../../services/health/health_channel.dart';
import '../../../services/health/health_models.dart';
import '../../../shared/logic/display_format.dart' show todayDateString;
import '../data/health_api.dart';
import '../data/health_settings_store.dart';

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
    required this.onWeightsImported,
    this.now = DateTime.now,
  }) : _channel = channel,
       _api = api,
       _store = store;

  final HealthChannel _channel;
  final HealthApi _api;
  final HealthSettingsStore _store;
  final String? Function() signedInUserId;
  final void Function(String userId) onWeightsImported;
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
    return _sync(userId, HealthKind.values.toSet(), days: kHealthRecentDays);
  }

  Future<void> afterWrite(String userId, HealthKind kind, String? date) {
    if (date == null) return _sync(userId, {kind}, days: kHealthRecentDays);
    final day = DateTime.parse(date);
    return _enqueue(userId, {kind}, day, day);
  }

  Future<void> turnOn(String userId, HealthKind kind) async {
    await _store.update(userId, (s) => s.withKind(kind, enabled: true));
    unawaited(_sync(userId, {kind}, days: kHealthFirstDays));
  }

  Future<void> turnOff(String userId, HealthKind kind) =>
      _store.update(userId, (s) => s.withKind(kind, enabled: false));

  Future<void> _sync(
    String userId,
    Set<HealthKind> kinds, {
    required int days,
  }) {
    final today = now();
    return _enqueue(
      userId,
      kinds,
      DateTime(today.year, today.month, today.day - (days - 1)),
      DateTime(today.year, today.month, today.day),
    );
  }

  Future<void> _enqueue(
    String userId,
    Set<HealthKind> kinds,
    DateTime first,
    DateTime last,
  ) =>
      _queue = _queue.then((_) async {
        try {
          await _run(userId, kinds, first, last);
        } catch (error) {
          debugPrint('health sync failed: ${error.runtimeType}');
        }
      });

  Future<void> _run(
    String userId,
    Set<HealthKind> kinds,
    DateTime first,
    DateTime last,
  ) async {
    final on = kinds.intersection((await _store.load(userId)).on);
    if (on.isEmpty) return;
    final access = await _channel.access();
    final steps = <Future<void> Function()>[
      if (on.contains(HealthKind.meals) && access.meals.mayUse)
        () => _sendMeals(userId, first, last),
      if (on.contains(HealthKind.weight)) ...[
        if (access.weightIn.mayUse) () => _bringWeights(userId),
        if (access.weightOut.mayUse) () => _sendWeights(userId, first, last),
      ],
      if (on.contains(HealthKind.steps) && access.steps.mayUse)
        () => _recordSteps(userId, first, last),
    ];
    for (final step in steps) {
      if (!_stillSignedIn(userId)) return;
      try {
        await step();
      } catch (error) {
        debugPrint('health sync step failed: ${error.runtimeType}');
      }
    }
  }

  Future<void> _sendMeals(String userId, DateTime first, DateTime last) async {
    final to = _dayAfter(last);
    final meals = await _api.meals(first, to);
    if (!_stillSignedIn(userId)) return;
    final prefix = _prefix(userId, 'meal');
    final written = await _channel.ownMeals(first, to);
    final wanted = {
      for (final meal in meals)
        if (meal.nutrients.isNotEmpty) '$prefix${meal.id}': meal,
    };
    final gone = _gone(written.keys, wanted.keys, prefix);
    final changed = [
      for (final MapEntry(key: id, value: meal) in wanted.entries)
        if ((written[id] ?? -1) < meal.version)
          (
            id: id,
            version: meal.version,
            name: meal.name,
            at: meal.at,
            nutrients: meal.nutrients,
          ),
    ];
    if (gone.isNotEmpty) await _channel.deleteMeals(gone);
    if (changed.isNotEmpty) await _channel.saveMeals(changed);
  }

  Future<void> _sendWeights(
    String userId,
    DateTime first,
    DateTime last,
  ) async {
    final typed = await _api.typedWeights(
      todayDateString(first),
      todayDateString(last),
    );
    if (!_stillSignedIn(userId)) return;
    final prefix = _prefix(userId, 'weight');
    final written = await _channel.ownWeights(first, _dayAfter(last));
    final wanted = {for (final entry in typed) '$prefix${entry.date}': entry};
    final gone = _gone(written.keys, wanted.keys, prefix);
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
    if (gone.isNotEmpty) await _channel.deleteWeights(gone);
    if (changed.isNotEmpty) await _channel.saveWeights(changed);
  }

  Future<void> _bringWeights(String userId) async {
    final current = now();
    final cursor = (await _store.load(userId)).weightCursor;
    final found = await _channel.weights(
      since: current.subtract(kHealthWeightHistory),
      cursor: cursor,
    );
    if (cursor == null && found.readings.isEmpty) return;
    final latest = <String, WeightReading>{};
    for (final reading in found.readings) {
      if (reading.kg < 30 || reading.kg > 300) continue;
      if (reading.at.isAfter(current)) continue;
      final day = todayDateString(reading.at);
      final kept = latest[day];
      if (kept == null || reading.at.isAfter(kept.at)) latest[day] = reading;
    }
    if (!_stillSignedIn(userId)) return;
    var changed = 0;
    final deleted = found.deleted;
    for (var i = 0; i < deleted.length; i += kHealthRemovalBatch) {
      changed += await _api.removeWeights(
        deleted.skip(i).take(kHealthRemovalBatch).toList(),
      );
    }
    if (latest.isNotEmpty) {
      changed += await _api.importWeights([
        for (final MapEntry(key: day, value: reading) in latest.entries)
          (
            date: day,
            kg: double.parse(reading.kg.toStringAsFixed(2)),
            id: reading.id,
          ),
      ]);
    }
    if (changed > 0) onWeightsImported(userId);
    await _store.update(userId, (s) => s.withCursor(found.cursor));
  }

  Future<void> _recordSteps(
    String userId,
    DateTime first,
    DateTime last,
  ) async {
    final days = await _channel.steps(
      todayDateString(first),
      todayDateString(last),
    );
    if (days.isEmpty || !_stillSignedIn(userId)) return;
    await _api.recordSteps(days);
  }

  bool _stillSignedIn(String userId) => signedInUserId() == userId;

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

  static List<String> _gone(
    Iterable<String> written,
    Iterable<String> wanted,
    String prefix,
  ) => [
    for (final id in written.toSet().difference(wanted.toSet()))
      if (id.startsWith(prefix)) id,
  ];
}
