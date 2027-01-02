import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../http/api_client.dart';
import 'health_models.dart';

typedef DayWeight = ({String date, double kg});

typedef DayReading = ({String date, double kg, String id, DateTime at});

class HealthApi {
  const HealthApi(this._api);

  final ApiClient _api;

  static const _root = '/api/v1/health-sync';

  Future<List<HealthMeal>> meals(DateTime from, DateTime to) async {
    final json = await _api.get<Map<String, dynamic>>(
      '$_root/meals?from=${from.toUtc().toIso8601String()}'
      '&to=${to.toUtc().toIso8601String()}',
    );
    return [
      for (final meal in (json['meals'] as List).cast<Map<String, dynamic>>())
        (
          id: meal['id'] as String,
          version: meal['version'] as int,
          name: meal['name'] as String,
          at: DateTime.parse(meal['loggedAt'] as String),
          nutrients: {
            for (final MapEntry(:key, :value)
                in (meal['nutrients'] as Map<String, dynamic>).entries)
              key: (value as num).toDouble(),
          },
        ),
    ];
  }

  Future<List<DayWeight>> typedWeights(String from, String to) async {
    final json = await _api.get<Map<String, dynamic>>(
      '$_root/weights?from=$from&to=$to',
    );
    return [
      for (final entry
          in (json['weights'] as List).cast<Map<String, dynamic>>())
        (
          date: entry['loggedDate'] as String,
          kg: (entry['weightKg'] as num).toDouble(),
        ),
    ];
  }

  Future<int> importWeights(List<DayReading> readings) async {
    final json = await _api.post<Map<String, dynamic>>('$_root/weights', {
      'readings': [
        for (final reading in readings)
          {
            'loggedDate': reading.date,
            'weightKg': reading.kg,
            'healthReadingId': reading.id,
            'measuredAt': reading.at.toUtc().toIso8601String(),
          },
      ],
    });
    return json['changed'] as int;
  }

  Future<int> removeWeights(List<String> ids) async {
    final json = await _api.delete<Map<String, dynamic>>('$_root/weights', {
      'healthReadingIds': ids,
    });
    return json['changed'] as int;
  }

  Future<void> recordSteps(List<DaySteps> days) =>
      _api.post<Map<String, dynamic>>('$_root/steps', {
        'days': [
          for (final day in days) {'date': day.date, 'steps': day.steps},
        ],
      });
}

final healthApiProvider = Provider<HealthApi>(
  (ref) => HealthApi(ref.watch(apiClientProvider)),
);
