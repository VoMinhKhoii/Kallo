import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:kallo_mobile/services/health/health_channel.dart';

class BridgeProbe extends StatefulWidget {
  const BridgeProbe({
    super.key,
    required this.api,
    required this.expectedSteps,
  });

  final int api;
  final Future<int> Function() expectedSteps;

  @override
  State<BridgeProbe> createState() => _BridgeProbeState();
}

class _BridgeProbeState extends State<BridgeProbe> {
  final _call = kHealthMethodChannel.invokeMethod<Object?>;
  final _now = DateTime.now();
  String? _cursor;
  String? _externalId;
  String _status = 'Bridge ready';

  DateTime _day(int days) => DateTime(_now.year, _now.month, _now.day + days);

  String _date(int days) => _day(days).toIso8601String().split('T').first;

  Map<String, Object> _window(int from, int to) => {
    'from': _day(from).millisecondsSinceEpoch,
    'to': _day(to).millisecondsSinceEpoch,
  };

  void _expect(bool passes, String name) {
    if (!passes) throw StateError(name);
    debugPrint('HEALTH PASS $name');
  }

  Map<String, Object> _meal(int version) => {
    'id': 'probe-bridge-meal',
    'version': version,
    'name': 'Synthetic meal',
    'at': _day(-2).millisecondsSinceEpoch,
    'nutrients': {
      'caloriesKcal': version == 1 ? 250.0 : 400.0,
      if (version == 1) 'ironMg': 3.0,
    },
  };

  Future<void> _saveMeal(int version) async {
    await _call('saveMeals', {
      'meals': [_meal(version)],
    });
  }

  Future<void> _availability() async {
    final expected =
        widget.api >= 34
            ? 'available'
            : widget.api >= 28
            ? 'needsInstall'
            : 'unavailable';
    _expect(
      await _call('getAvailability') == expected,
      'availability $expected',
    );
  }

  Future<void> _denied() async {
    final access = (await _call('getAccess'))! as Map;
    _expect(
      access.length == 4 && access.values.every((flag) => flag == 'denied'),
      'all access denied',
    );
    try {
      await _saveMeal(1);
    } on PlatformException catch (error) {
      _expect(error.code == 'noAccess', 'save denied with noAccess');
      return;
    }
    throw StateError('save returned without permission');
  }

  Future<void> _request() async {
    final response =
        (await _call('requestAccess', {
              'kinds': ['meals'],
            }).timeout(const Duration(seconds: 75)))!
            as Map;
    final actual = (await _call('getAccess'))! as Map;
    _expect(
      response.length == 4 &&
          response.keys.every((key) => response[key] == actual[key]),
      'request returned real access',
    );
  }

  Future<void> _own() async {
    final access = (await _call('getAccess'))! as Map;
    _expect(
      access['meals'] == 'granted' &&
          access['weightOut'] == 'granted' &&
          access['weightIn'] == 'denied' &&
          access['steps'] == 'denied',
      'only write access granted',
    );
    await _saveMeal(1);
    await _call('saveWeights', {
      'weights': [
        {
          'id': 'probe-bridge-weight',
          'version': 1,
          'at': _day(-2).millisecondsSinceEpoch,
          'kg': 82.0,
        },
      ],
    });
    final meals = (await _call('readOwnMeals', _window(-8, 1)))! as List;
    _expect(
      meals.length == 1 &&
          meals.single['id'] == 'probe-bridge-meal' &&
          meals.single['version'] == 1,
      'write-only own meals',
    );
    final weights = (await _call('readOwnWeights', _window(-8, 1)))! as List;
    _expect(
      weights.length == 1 && weights.single['id'] == 'probe-bridge-weight',
      'write-only own weights',
    );
    for (final method in ['readOwnMeals', 'readOwnWeights']) {
      final before = (await _call(method, _window(-3, -2)))! as List;
      final exact = (await _call(method, _window(-2, -1)))! as List;
      _expect(before.isEmpty && exact.length == 1, '$method midnight boundary');
    }
  }

  Future<void> _replace() async {
    await _saveMeal(2);
    final meals = (await _call('readOwnMeals', _window(-8, 1)))! as List;
    _expect(
      meals.length == 1 &&
          meals.single['id'] == 'probe-bridge-meal' &&
          meals.single['version'] == 2,
      'edited meal retains its ID and advances its version',
    );
  }

  Future<void> _initial() async {
    final response =
        (await _call('readWeights', {
              'since': _day(-8).millisecondsSinceEpoch,
              'cursor': null,
            }))!
            as Map;
    final readings = response['readings'] as List;
    _cursor = response['cursor'] as String;
    _expect(
      readings.length == 1 &&
          readings.single['kg'] == 71.0 &&
          (response['deleted'] as List).isEmpty,
      'full weights exclude own data',
    );
    _externalId = readings.single['id'] as String;
    _expect(_externalId!.isNotEmpty, 'full weight has stable ID');
  }

  Future<void> _steps() async {
    final steps =
        (await _call('readSteps', {'from': _date(-6), 'to': _date(-2)}))!
            as List;
    _expect(
      steps.length == 1 && steps.single['date'] == _date(-4),
      'steps omit empty days',
    );
    _expect(
      steps.single['steps'] == await widget.expectedSteps(),
      'steps deduplicate overlaps',
    );
  }

  Future<void> _delta() async {
    _expect(_cursor != null, 'first cursor retained');
    final delta =
        (await _call('readWeights', {
              'since': _now.millisecondsSinceEpoch,
              'cursor': _cursor,
            }))!
            as Map;
    final readings = delta['readings'] as List;
    _expect(
      readings.length == 1 &&
          readings.single['at'] < _now.millisecondsSinceEpoch,
      'cursor reads backdated weight',
    );
    _expect(
      (delta['deleted'] as List).contains(_externalId),
      'cursor deletion matches original ID',
    );
    final fallback =
        (await _call('readWeights', {
              'since': _day(-10).millisecondsSinceEpoch,
              'cursor': 'probe-invalid',
            }))!
            as Map;
    _expect(
      (fallback['readings'] as List).length == 1 &&
          (fallback['deleted'] as List).isEmpty,
      'garbage cursor behaves like null',
    );
  }

  Future<void> _delete() async {
    await _call('deleteMeals', {
      'ids': ['missing-id'],
    });
    _expect(
      ((await _call('readOwnMeals', _window(-8, 1)))! as List).length == 1,
      'unknown ID ignored',
    );
    await _call('deleteMeals', {
      'ids': ['probe-bridge-meal'],
    });
    _expect(
      ((await _call('readOwnMeals', _window(-8, 1)))! as List).isEmpty,
      'own meal deleted',
    );
  }

  Future<void> _run(String name, Future<void> Function() test) async {
    try {
      await test();
      setState(() => _status = '$name done');
      debugPrint('HEALTH DONE $name');
    } on Object catch (error) {
      setState(() => _status = '$name failed');
      if (error is StateError) {
        debugPrint('HEALTH FAIL $name ${error.message}');
      } else if (error is PlatformException) {
        debugPrint('HEALTH FAIL $name platform ${error.code}');
      } else {
        debugPrint('HEALTH FAIL $name ${error.runtimeType}');
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final tests = <String, Future<void> Function()>{
      'Availability': _availability,
      'Denied': _denied,
      'Request': _request,
      'Own records': _own,
      'Replace meal': _replace,
      'Full weights': _initial,
      'Steps': _steps,
      'Changes': _delta,
      'Delete meals': _delete,
    };
    return MaterialApp(
      home: Scaffold(
        body: SafeArea(
          child: ListView(
            children: [
              Text(_status),
              for (final test in tests.entries)
                TextButton(
                  onPressed: () => _run(test.key, test.value),
                  child: Text(test.key),
                ),
            ],
          ),
        ),
      ),
    );
  }
}
