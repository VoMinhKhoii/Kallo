import 'package:flutter_test/flutter_test.dart';
import 'package:kallo_mobile/features/nutrition/logic/overview/calorie_change.dart';
import 'package:kallo_mobile/features/nutrition/logic/overview/days_in_range.dart';
import 'package:kallo_mobile/shared/widgets/badges/trend_badge.dart';

void main() {
  group('the calorie change', () {
    (TrendDirection, TrendTone) read(
      double average,
      double previous, [
      double? target = 2000,
    ]) {
      final change = CalorieChange(
        average: average,
        previous: previous,
        target: target,
      );
      return (change.direction, change.tone);
    }

    test('is green when it moves toward the target from either side', () {
      expect(read(2110, 2220), (TrendDirection.down, TrendTone.good));
      expect(read(1800, 1600), (TrendDirection.up, TrendTone.good));
      expect(read(1950, 2200), (TrendDirection.down, TrendTone.good));
    });

    test('is red when it moves away, even when that means eating less', () {
      expect(read(1500, 1800), (TrendDirection.down, TrendTone.bad));
      expect(read(2400, 2100), (TrendDirection.up, TrendTone.bad));
      expect(read(1600, 2100), (TrendDirection.down, TrendTone.bad));
    });

    test('is grey and flat under 50 kcal, or with no target', () {
      expect(read(2049, 2000), (TrendDirection.flat, TrendTone.neutral));
      expect(read(2050, 2000), (TrendDirection.up, TrendTone.bad));
      expect(read(1500, 1900, null), (TrendDirection.flat, TrendTone.neutral));
      expect(read(1500, 1900, 0), (TrendDirection.flat, TrendTone.neutral));
    });

    test('takes no side when it lands as far past the target', () {
      expect(read(1900, 2100), (TrendDirection.down, TrendTone.neutral));
    });

    test('reads the numbers people see, not their decimals', () {
      expect(read(2050.2, 2000.2), (TrendDirection.up, TrendTone.bad));
      expect(read(1900.2, 2099.8), (TrendDirection.down, TrendTone.neutral));
    });

    test('gives the size of the change', () {
      expect(CalorieChange(average: 1, previous: 90, target: 9).kcal, 89);
    });
  });

  group('days in the range', () {
    int days(String today, {DateTime? joined, int logged = 0}) => daysInRange(
      period: (startDate: '2026-12-20', endDate: '2026-12-26'),
      today: today,
      joined: joined,
      loggedDays: logged,
    );

    test('stop at today in a week that is still running', () {
      expect(days('2026-12-20'), 1);
      expect(days('2026-12-25'), 6);
      expect(days('2026-12-26'), 7);
      expect(days('2027-01-04'), 7);
    });

    test('start when the account did', () {
      expect(days('2026-12-26', joined: DateTime(2026, 12, 24, 23)), 3);
      expect(days('2026-12-26', joined: DateTime(2026, 9, 1)), 7);
    });

    test('never fall under the days logged for before the account', () {
      expect(days('2026-12-26', joined: DateTime(2026, 12, 26), logged: 4), 4);
    });
  });
}
