import 'dart:convert';
import 'dart:io';

import 'package:flutter_test/flutter_test.dart';
import 'package:kallo_mobile/shared/data/countries.dart';
import 'package:kallo_mobile/shared/regional/regional.dart';
import 'package:kallo_mobile/shared/regional/regions.dart';

Object? _repoJson(String path) =>
    jsonDecode(File('../../lib/core/regional/$path').readAsStringSync());

void main() {
  final shared = _repoJson('__tests__/cases.json') as Map<String, dynamic>;
  final now = DateTime.parse(shared['now'] as String);

  final formats = <String, String Function(Regional r, List<DateTime> d)>{
    'fullDay': (r, d) => r.fullDay(d[0], now: now),
    'day': (r, d) => r.day(d[0], now: now),
    'shortDay': (r, d) => r.shortDay(d[0], now: now),
    'axisDay': (r, d) => r.axisDay(d[0]),
    'datedDay': (r, d) => r.datedDay(d[0]),
    'month': (r, d) => r.month(d[0]),
    'monthName': (r, d) => r.monthName(d[0].month),
    'monthSpan': (r, d) => r.monthSpan(d[0], d[1]),
    'range': (r, d) => r.range(d[0], d[1], now: now),
    'weekday': (r, d) => r.weekday(d[0]),
    'weekdayInitial': (r, d) => r.weekdayInitial(d[0]),
    'time': (r, d) => r.time(d[0]),
    'weekStart': (r, d) => '${r.weekStart}',
  };

  for (final raw in shared['cases'] as List) {
    final c = raw as Map<String, dynamic>;
    final args = (c['args'] as List).cast<String>();
    test('${c['format']} $args for ${c['language']} in ${c['country']}', () {
      final r = Regional.resolve(
        c['language'] as String,
        c['country'] as String?,
        c['weekStartsOn'] as int?,
      );
      expect(
        formats[c['format']]!(r, args.map(DateTime.parse).toList()),
        c['expected'],
      );
    });
  }

  test('the country table matches the web', () {
    final web = _repoJson('regions.json') as Map<String, dynamic>;
    expect({
      for (final MapEntry(:key, :value) in kRegions.entries)
        key: {
          'code': value.code,
          'monthFirst': value.monthFirst,
          'clock12': value.clock12,
          'weekStart': value.weekStart,
        },
    }, web);
    expect(kRegions.keys.toSet(), {for (final c in kCountries) c.value});
  });
}
