import 'package:flutter_test/flutter_test.dart';
import 'package:intl/date_symbol_data_local.dart';
import 'package:kallo_mobile/features/circle/data/feed_time.dart';

void main() {
  setUpAll(() async {
    await initializeDateFormatting('en', null);
    await initializeDateFormatting('vi', null);
  });

  final now = DateTime(2026, 12, 17, 9);

  test('today keeps the plain wording', () {
    final today = DateTime(2026, 12, 17, 0, 5).toUtc().toIso8601String();
    expect(loggedDayLabel(today, now: now, locale: 'en'), isNull);
  });

  test('another day this year names the day in each language', () {
    final earlier = DateTime(2026, 12, 14, 12).toUtc().toIso8601String();
    expect(loggedDayLabel(earlier, now: now, locale: 'en'), 'Dec 14');
    expect(loggedDayLabel(earlier, now: now, locale: 'vi'), '14 thg 12');
  });

  test('another year carries the year', () {
    final lastYear = DateTime(2025, 12, 14, 12).toUtc().toIso8601String();
    expect(loggedDayLabel(lastYear, now: now, locale: 'en'), 'Dec 14, 2025');
    expect(loggedDayLabel(lastYear, now: now, locale: 'vi'), '14 thg 12, 2025');
  });

  test('the viewer local day decides, not the UTC one', () {
    final lateLocal = DateTime(2026, 12, 16, 23, 30);
    expect(
      loggedDayLabel(
        lateLocal.toUtc().toIso8601String(),
        now: now,
        locale: 'en',
      ),
      'Dec 16',
    );
  });

  test('a missing or unreadable time falls back to the plain wording', () {
    expect(loggedDayLabel(null, now: now, locale: 'en'), isNull);
    expect(loggedDayLabel('soon', now: now, locale: 'en'), isNull);
  });
}
