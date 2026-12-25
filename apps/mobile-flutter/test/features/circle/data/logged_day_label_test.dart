import 'package:flutter_test/flutter_test.dart';
import 'package:kallo_mobile/features/circle/data/feed_time.dart';
import 'package:kallo_mobile/shared/regional/regional.dart';

void main() {
  final now = DateTime(2026, 12, 17, 9);
  final en = Regional.resolve('en');
  final vi = Regional.resolve('vi');

  test('today keeps the plain wording', () {
    final today = DateTime(2026, 12, 17, 0, 5).toUtc().toIso8601String();
    expect(loggedDayLabel(today, now: now, regional: en), isNull);
  });

  test('another day this year names the day in each language', () {
    final earlier = DateTime(2026, 12, 14, 12).toUtc().toIso8601String();
    expect(loggedDayLabel(earlier, now: now, regional: en), 'Dec 14');
    expect(loggedDayLabel(earlier, now: now, regional: vi), '14/12');
  });

  test('another year carries the year', () {
    final lastYear = DateTime(2025, 12, 14, 12).toUtc().toIso8601String();
    expect(loggedDayLabel(lastYear, now: now, regional: en), 'Dec 14, 2025');
    expect(loggedDayLabel(lastYear, now: now, regional: vi), '14/12/2025');
  });

  test('the viewer local day decides, not the UTC one', () {
    final lateLocal = DateTime(2026, 12, 16, 23, 30);
    expect(
      loggedDayLabel(
        lateLocal.toUtc().toIso8601String(),
        now: now,
        regional: en,
      ),
      'Dec 16',
    );
  });

  test('a missing or unreadable time falls back to the plain wording', () {
    expect(loggedDayLabel(null, now: now, regional: en), isNull);
    expect(loggedDayLabel('soon', now: now, regional: en), isNull);
  });
}
