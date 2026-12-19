import 'dart:convert';
import 'dart:io';

import 'package:flutter_test/flutter_test.dart';

const _copy = {
  'kcalEaten': 'Kcal eaten',
  'eatenShort': 'Eaten',
  'kcalRemaining': 'Kcal left',
  'remainingShort': 'Left',
  'loggedOfTarget': 'Ate {logged}/{target}',
  'leftOfTarget': '{left}/{target} left',
  'overTargetBy': '{over} over {target}',
  'fraction': '{logged}/{target}',
  'protein': 'Protein',
  'carbs': 'Carbs',
  'fat': 'Fat',
  'signedOut': 'Sign in to track',
  'open': 'Open Kallo',
  'refresh': 'Open Kallo to refresh your day.',
  'lastUpdated': 'Last updated {time}',
  'empty': 'No meals logged yet.',
  'goal': 'Goal {target}',
};

const _nutrients = ['kcal', 'protein', 'carbs', 'fat'];

Map<String, int> _macros(int kcal, int protein, int carbs, int fat) => {
  'kcal': kcal,
  'protein': protein,
  'carbs': carbs,
  'fat': fat,
};

Map<String, Object?> _snapshot([Map<String, Object?> changes = const {}]) => {
  'v': 3,
  'date': '2026-12-19',
  'locale': 'en',
  'signedIn': true,
  'showRemaining': false,
  'waiting': false,
  'empty': false,
  'target': _macros(1932, 145, 169, 75),
  'eaten': _macros(0, 0, 0, 0),
  'floors': <String>[],
  'unknown': <String>[],
  'staleAt': '',
  'meals': <Map<String, String>>[],
  'copy': _copy,
  ...changes,
};

Map<String, String> _meal(String kcal) => {
  'time': '8:15',
  'text': 'Breakfast',
  'kcal': kcal,
};

final Map<String, String> _stored = {
  'version1': jsonEncode(_snapshot({'v': 1})),
  'version2': jsonEncode(_snapshot({'v': 2})),
  'mainVersion2': jsonEncode(
    _snapshot({'v': 2, 'showRemaining': true})
      ..remove('waiting')
      ..remove('empty')
      ..remove('unknown')
      ..remove('staleAt'),
  ),
  'recoveryVersion2': jsonEncode(_snapshot({'v': 2})..remove('showRemaining')),
  'missingShowRemaining': jsonEncode(_snapshot()..remove('showRemaining')),
  'missingWaiting': jsonEncode(_snapshot()..remove('waiting')),
  'missingUnknown': jsonEncode(_snapshot()..remove('unknown')),
  'garbage': '{',
  'waiting': jsonEncode(
    _snapshot({
      'signedIn': false,
      'waiting': true,
      'target': _macros(0, 0, 0, 0),
    }),
  ),
  'signedOut': jsonEncode(
    _snapshot({'signedIn': false, 'target': _macros(0, 0, 0, 0)}),
  ),
  'empty': jsonEncode(_snapshot({'empty': true})),
  'unknown': jsonEncode(
    _snapshot({
      'unknown': _nutrients,
      'meals': [_meal('N/A')],
    }),
  ),
  'partial': jsonEncode(
    _snapshot({
      'eaten': _macros(400, 20, 50, 10),
      'floors': _nutrients,
      'meals': [_meal('400 kcal'), _meal('N/A')],
    }),
  ),
  'stale': jsonEncode(
    _snapshot({
      'eaten': _macros(450, 30, 55, 12),
      'staleAt': '12:40',
      'meals': [_meal('450 kcal')],
    }),
  ),
  'cutting': jsonEncode(
    _snapshot({
      'showRemaining': true,
      'eaten': _macros(450, 30, 55, 12),
      'staleAt': '12:40',
      'meals': [_meal('450 kcal')],
    }),
  ),
  'cuttingOver': jsonEncode(
    _snapshot({
      'showRemaining': true,
      'eaten': _macros(2000, 30, 55, 12),
      'meals': [_meal('2,000 kcal')],
    }),
  ),
  'cuttingPartial': jsonEncode(
    _snapshot({
      'showRemaining': true,
      'eaten': _macros(400, 20, 50, 10),
      'floors': _nutrients,
      'meals': [_meal('400 kcal'), _meal('N/A')],
    }),
  ),
  'cuttingUnknown': jsonEncode(
    _snapshot({
      'showRemaining': true,
      'unknown': _nutrients,
      'meals': [_meal('N/A')],
    }),
  ),
};

void main() {
  final swiftc = Process.runSync('which', ['swiftc']).exitCode == 0;

  test(
    'the iOS widget words every stored day, and none, honestly',
    () async {
      final out = Directory.systemTemp.createTempSync('today_widget_states');
      addTearDown(() => out.deleteSync(recursive: true));
      for (final MapEntry(key: name, value: json) in _stored.entries) {
        File('${out.path}/$name.json').writeAsStringSync(json);
      }
      final binary = '${out.path}/today_widget_states_check';
      final build = await Process.run('swiftc', [
        'ios/TodayWidget/TodaySnapshot.swift',
        'ios/TodayWidget/WidgetFormat.swift',
        'test/ios/today_widget_states_check.swift',
        '-o',
        binary,
      ]);
      expect(build.exitCode, 0, reason: '${build.stdout}${build.stderr}');

      final run = await Process.run(
        binary,
        [out.path],
        stdoutEncoding: utf8,
        stderrEncoding: utf8,
      );
      final lines = (run.stdout as String).trim().split('\n');
      expect(lines.where((line) => line.startsWith('FAIL')), isEmpty);
      expect(
        lines.where((line) => line.startsWith('ok ')),
        hasLength(51),
        reason: '${run.stderr}',
      );
      expect(run.exitCode, 0);
    },
    skip: swiftc ? false : 'swiftc is not on PATH',
    timeout: const Timeout(Duration(minutes: 3)),
  );
}
