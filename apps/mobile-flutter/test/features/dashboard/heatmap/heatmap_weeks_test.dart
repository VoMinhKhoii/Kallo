import 'dart:convert';
import 'dart:io';

import 'package:flutter_test/flutter_test.dart';
import 'package:kallo_mobile/features/dashboard/logic/heatmap_range.dart';
import 'package:kallo_mobile/features/dashboard/logic/heatmap_weeks.dart';
import 'package:kallo_mobile/models/profile/heatmap.dart';

void main() {
  final shared =
      jsonDecode(
            File(
              '../../lib/domain/dashboard/__tests__/heatmap-weeks.json',
            ).readAsStringSync(),
          )
          as Map<String, dynamic>;
  HeatmapData grid(String key) =>
      HeatmapData.fromJson(shared[key] as Map<String, dynamic>);

  test('the web cases give the same weeks and months', () {
    final input = grid('input');
    expect(startHeatmapWeeksOn(input, 0).toJson(), grid('sunday').toJson());
    expect(startHeatmapWeeksOn(input, 6).toJson(), grid('saturday').toJson());
  });

  test('30 days that touch six weeks still read as 30 days', () {
    expect(heatmapRangeForColumns(6), HeatmapRange.d30);
    expect(heatmapRangeForColumns(13), HeatmapRange.d90);
  });

  test('a Monday week is left untouched', () {
    final input = grid('input');
    expect(startHeatmapWeeksOn(input, 1), same(input));
  });
}
