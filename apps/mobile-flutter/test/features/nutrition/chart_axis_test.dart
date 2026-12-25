import 'package:flutter_test/flutter_test.dart';

import 'package:kallo_mobile/features/nutrition/logic/bucket_tick_labels.dart';
import 'package:kallo_mobile/shared/regional/regional.dart';

/// `count` consecutive bucket start dates stepping `stepDays` from `start`.
/// Built in UTC: `add(Duration(days:))` moves fixed 24-hour spans, so a local
/// DST transition inside the series would shift a bucket onto the previous
/// calendar date and make the fixture machine-dependent.
List<String> _dates(String start, int count, int stepDays) {
  final first = DateTime.parse('${start}T00:00:00Z');
  return [
    for (var i = 0; i < count; i++)
      first
          .add(Duration(days: i * stepDays))
          .toIso8601String()
          .substring(0, 10),
  ];
}

void main() {
  group('buildBucketTickLabels', () {
    test('labels every column on the 7-day axis', () {
      // 2026-05-04 is a Monday.
      final labels = buildBucketTickLabels(
        _dates('2026-05-04', 7, 1),
        'day',
        Regional.resolve('en'),
      );
      expect(labels, ['M', 'T', 'W', 'T', 'F', 'S', 'S']);
    });

    test('labels every column on the 30-day (5 week) axis', () {
      final labels = buildBucketTickLabels(
        _dates('2026-05-04', 5, 7),
        'week',
        Regional.resolve('en'),
      );
      expect(labels, ['May 4', 'May 11', 'May 18', 'May 25', 'Jun 1']);
    });

    test('anchors the 90-day axis at month boundaries', () {
      // 13 weekly buckets from 2026-02-02 span February through April.
      final labels = buildBucketTickLabels(
        _dates('2026-02-02', 13, 7),
        'week',
        Regional.resolve('en'),
      );
      expect(labels.length, 13);
      expect(labels.where((l) => l.isNotEmpty).toList(), ['Feb', 'Mar', 'Apr']);
      expect(labels.first, 'Feb');
    });

    test('uses a compact Th<n> month anchor in Vietnamese', () {
      // CLDR's vi abbreviation ("Tháng 2") is wide enough that the last anchor
      // runs off the card and the neighbours nearly touch, so this axis uses
      // the same compact scheme as its weekday labels.
      final labels = buildBucketTickLabels(
        _dates('2026-02-02', 13, 7),
        'week',
        Regional.resolve('vi'),
      );
      expect(labels.where((l) => l.isNotEmpty), ['Th2', 'Th3', 'Th4']);
    });

    test('keeps the Vietnamese weekday scheme on the short day axis', () {
      // 2026-05-03 is a Sunday → "CN"; 2026-05-04 is a Monday → "T2".
      final labels = buildBucketTickLabels(
        _dates('2026-05-03', 2, 1),
        'day',
        Regional.resolve('vi'),
      );
      expect(labels, ['CN', 'T2']);
    });
  });
}
