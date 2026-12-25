import 'dart:math' as math;

import 'package:kallo_mobile/models/profile/heatmap.dart';
import 'package:kallo_mobile/models/profile/weight.dart';

const progressToday = '2026-12-23';

const tidyWeeks = [
  '    o-x',
  'onnl-x-',
  'ooo-oxl',
  'nonooo-',
  'oolooc-',
  'o-noxxn',
  'nooooon',
  'olnooxo',
  'ooooocp',
  'onolo-x',
  'oooooox',
  'ooooonp',
  'ooooooo',
  'oot....',
];

const messyWeeks = [
  '    xo-',
  'nxl-oxn',
  'ol-oxox',
  'xno-oxl',
  '-olxoc-',
  'oxloxoo',
  'lnnx-ox',
  'xo-oloc',
  'onxln-p',
  'ooxonlo',
  'n-xoxox',
  'ooloonp',
  'noxoxox',
  'xot....',
];

final DateTime _start = DateTime.utc(2026, 9, 21);

String _iso(int day) => DateTime.utc(
  _start.year,
  _start.month,
  _start.day + day,
).toIso8601String().substring(0, 10);

HeatmapData heatmapOf(List<String> weeks) {
  HeatmapCell cellAt(int day, int week) {
    final index = week * 7 + day;
    final code = weeks[week][day];
    final k = index * 37 % 11 / 11;
    final ratio = switch (code) {
      'o' => 0.9 + k * 0.22,
      'n' => 0.68 + k * 0.14,
      'l' => 0.43 + k * 0.18,
      'x' => 1.2 + k * 0.3,
      'c' => 1.55,
      'p' => 0.408,
      't' => 0.58,
      _ => null,
    };
    final open = code == 'p' || code == 't';
    return HeatmapCell(
      date: _iso(index),
      ratio: open ? null : ratio,
      consumedRatio: ratio,
      calories:
          ratio == null
              ? null
              : code == 'p'
              ? 800
              : (ratio * 1961 / 10).round() * 10,
      hasCheatMeal: code == 'c',
      status: switch (code) {
        ' ' => HeatmapCellStatus.outside,
        '.' => HeatmapCellStatus.future,
        '-' => HeatmapCellStatus.unlogged,
        'p' || 't' => HeatmapCellStatus.partial,
        _ => HeatmapCellStatus.logged,
      },
    );
  }

  return HeatmapData(
    cells: [
      for (var day = 0; day < 7; day++)
        [for (var week = 0; week < weeks.length; week++) cellAt(day, week)],
    ],
    monthHeaders: const [],
  );
}

List<({String date, double kg})> get noisyWeights {
  double noise(int i, double a, double b) =>
      (math.sin(i * a + b) * 43758.5453).remainder(1).abs();
  var water = 0.0;
  final out = <({String date, double kg})>[];
  for (var i = -89; i <= 0; i++) {
    water = water * 0.55 + (noise(i, 127.1, 11.7) - 0.5) * 0.95;
    if (noise(i, 269.5, 3.3) > 0.72 && i != 0) continue;
    final kg = 68.6 - 0.036 * i + water;
    out.add((date: _iso(93 + i), kg: (kg * 10).round() / 10));
  }
  return out;
}

WeightSummaryData weightsOf(
  List<({String date, double kg})> entries, {
  required bool recent,
  WeightGoalDirection goal = WeightGoalDirection.down,
}) {
  final kept = [
    for (final entry in entries)
      if (!recent || entry.date.compareTo(_iso(64)) >= 0) entry,
  ];
  return WeightSummaryData(
    range: recent ? '30d' : '90d',
    weights: [for (final entry in kept) entry.kg],
    weightDates: [for (final entry in kept) entry.date],
    currentWeight: entries.lastOrNull?.kg ?? 68.9,
    todayWeight: null,
    weightPlaceholder: entries.lastOrNull?.kg ?? 68.9,
    daysLogged: kept.length,
    periodStartWeight: 70,
    expectedEndWeight: 68,
    goalDirection: goal,
    periodElapsedDays: 29,
    projectedEndWeight: 68,
    canProject: false,
  );
}
