import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import 'health_models.dart';

const MethodChannel kHealthMethodChannel = MethodChannel(
  'com.khoivo.nham/health',
);

class HealthChannel {
  const HealthChannel([this.channel = kHealthMethodChannel]);

  final MethodChannel channel;

  Future<HealthAvailability> availability() async {
    try {
      final name = await channel.invokeMethod<String>('getAvailability');
      return HealthAvailability.values.asNameMap()[name] ??
          HealthAvailability.unavailable;
    } on MissingPluginException {
      return HealthAvailability.unavailable;
    }
  }

  Future<HealthAccess> access() => _access('getAccess');

  Future<HealthAccess> requestAccess(HealthKind kind) =>
      _access('requestAccess', {
        'kinds': [kind.name],
      });

  Future<void> openSettings() =>
      channel.invokeMethod<void>('openHealthSettings');

  Future<Map<String, int>> ownMeals(DateTime from, DateTime to) async => {
    for (final entry in await _list('readOwnMeals', _window(from, to)))
      entry['id'] as String: entry['version'] as int,
  };

  Future<void> saveMeals(Map<String, HealthMeal> meals) =>
      channel.invokeMethod<void>('saveMeals', {
        'meals': [
          for (final MapEntry(key: id, value: meal) in meals.entries)
            {
              'id': id,
              'version': meal.version,
              'name': meal.name,
              'at': meal.at.millisecondsSinceEpoch,
              'nutrients': meal.nutrients,
            },
        ],
      });

  Future<void> deleteMeals(List<String> ids) =>
      channel.invokeMethod<void>('deleteMeals', {'ids': ids});

  Future<Map<String, double>> ownWeights(DateTime from, DateTime to) async => {
    for (final entry in await _list('readOwnWeights', _window(from, to)))
      entry['id'] as String: (entry['kg'] as num).toDouble(),
  };

  Future<void> saveWeights(List<HealthWeight> weights) =>
      channel.invokeMethod<void>('saveWeights', {
        'weights': [
          for (final weight in weights)
            {
              'id': weight.id,
              'version': weight.version,
              'at': weight.at.millisecondsSinceEpoch,
              'kg': weight.kg,
            },
        ],
      });

  Future<void> deleteWeights(List<String> ids) =>
      channel.invokeMethod<void>('deleteWeights', {'ids': ids});

  Future<WeightChanges> weights({
    required DateTime since,
    required String? cursor,
  }) async {
    final answer =
        (await channel.invokeMethod<Map<Object?, Object?>>('readWeights', {
          'since': since.millisecondsSinceEpoch,
          'cursor': cursor,
        }))!;
    return (
      cursor: answer['cursor'] as String,
      readings: [
        for (final entry in _entries(answer['readings']))
          (
            id: entry['id'] as String,
            at: DateTime.fromMillisecondsSinceEpoch(entry['at'] as int),
            kg: (entry['kg'] as num).toDouble(),
          ),
      ],
      deleted: (answer['deleted']! as List<Object?>).cast<String>(),
    );
  }

  Future<List<DaySteps>> steps(String from, String to) async => [
    for (final entry in await _list('readSteps', {'from': from, 'to': to}))
      (date: entry['date'] as String, steps: entry['steps'] as int),
  ];

  Future<HealthAccess> _access(String method, [Object? arguments]) async =>
      HealthAccess.fromMap(
        (await channel.invokeMethod<Map<Object?, Object?>>(method, arguments))!,
      );

  Future<List<Map<Object?, Object?>>> _list(
    String method,
    Object arguments,
  ) async =>
      _entries(await channel.invokeMethod<List<Object?>>(method, arguments));

  static List<Map<Object?, Object?>> _entries(Object? raw) =>
      (raw! as List<Object?>).cast<Map<Object?, Object?>>();

  static Map<String, int> _window(DateTime from, DateTime to) => {
    'from': from.millisecondsSinceEpoch,
    'to': to.millisecondsSinceEpoch,
  };
}

final healthChannelProvider = Provider<HealthChannel>(
  (ref) => const HealthChannel(),
);
