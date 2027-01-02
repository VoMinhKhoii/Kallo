import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:kallo_mobile/services/health/health_api.dart';
import 'package:kallo_mobile/services/health/health_settings_store.dart';
import 'package:kallo_mobile/services/health/health_channel.dart';
import 'package:kallo_mobile/services/health/health_models.dart';

class FakePhone {
  Map<String, String> access = {
    'meals': 'granted',
    'weightOut': 'granted',
    'weightIn': 'unknown',
    'steps': 'unknown',
  };
  final meals = <String, int>{};
  final weights = <String, double>{};
  List<Map<String, Object>> readings = [];
  List<Map<String, Object>>? stillThere;
  List<Map<String, Object>> steps = [];
  List<String> deleted = [];
  String? cursorSeen;
  final calls = <MethodCall>[];

  void plugIn() => TestDefaultBinaryMessengerBinding
      .instance
      .defaultBinaryMessenger
      .setMockMethodCallHandler(kHealthMethodChannel, answer);

  Future<Object?> answer(MethodCall call) async {
    calls.add(call);
    final args = call.arguments as Map<Object?, Object?>?;
    switch (call.method) {
      case 'getAvailability':
        return 'available';
      case 'getAccess' || 'requestAccess':
        return access;
      case 'readOwnMeals':
        return [
          for (final MapEntry(:key, :value) in meals.entries)
            {'id': key, 'version': value},
        ];
      case 'saveMeals':
        for (final meal in args!['meals']! as List) {
          meals[(meal as Map)['id'] as String] = meal['version'] as int;
        }
      case 'deleteMeals':
        (args!['ids']! as List).forEach(meals.remove);
      case 'readOwnWeights':
        return [
          for (final MapEntry(:key, :value) in weights.entries)
            {'id': key, 'kg': value},
        ];
      case 'saveWeights':
        for (final entry in args!['weights']! as List) {
          weights[(entry as Map)['id'] as String] = entry['kg'] as double;
        }
      case 'deleteWeights':
        (args!['ids']! as List).forEach(weights.remove);
      case 'readWeights':
        cursorSeen = args!['cursor'] as String?;
        return {
          'cursor': cursorSeen == null ? 'next' : 'after-$cursorSeen',
          'readings': cursorSeen == null ? stillThere ?? readings : readings,
          'deleted': cursorSeen == null ? <String>[] : deleted,
        };
      case 'readSteps':
        return steps;
    }
    return null;
  }

  Iterable<String> get methods => calls.map((call) => call.method);
}

class FakeServer implements HealthApi {
  List<HealthMeal> saved = [];
  List<DayWeight> typed = [];
  final imported = <String, WeightReading>{};
  final removed = <List<String>>[];
  final steps = <DaySteps>[];
  final windows = <(DateTime, DateTime)>[];
  int changed = 1;
  void Function()? duringMeals;
  void Function()? duringRemoval;
  Object? importError;

  @override
  Future<List<HealthMeal>> meals(DateTime from, DateTime to) async {
    windows.add((from, to));
    duringMeals?.call();
    return saved;
  }

  @override
  Future<List<DayWeight>> typedWeights(String from, String to) async => typed;

  @override
  Future<int> importWeights(Map<String, WeightReading> byDay) async {
    if (importError case final error?) throw error;
    imported.addAll(byDay);
    return changed;
  }

  @override
  Future<int> removeWeights(List<String> ids) async {
    removed.add(ids);
    duringRemoval?.call();
    return changed;
  }

  @override
  Future<void> recordSteps(List<DaySteps> days) async => steps.addAll(days);
}

class MemoryHealthStore extends HealthSettingsStore {
  HealthSettings settings = const HealthSettings();

  @override
  Future<HealthSettings> load(String userId) async => settings;

  @override
  Future<void> update(
    String userId,
    HealthSettings Function(HealthSettings settings) change,
  ) async => settings = change(settings);
}
