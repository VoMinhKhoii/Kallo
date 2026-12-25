import '../../../../shared/widgets/badges/trend_badge.dart';

const double kSteadyKcal = 50;

class CalorieChange {
  const CalorieChange._(this.kcal, this.direction, this.tone);

  factory CalorieChange({
    required double average,
    required double previous,
    required double? target,
  }) {
    final change = average - previous;
    if (change.abs() < kSteadyKcal || target == null || target <= 0) {
      return CalorieChange._(
        change.abs(),
        TrendDirection.flat,
        TrendTone.neutral,
      );
    }
    final gap = (average - target).abs();
    final previousGap = (previous - target).abs();
    return CalorieChange._(
      change.abs(),
      change > 0 ? TrendDirection.up : TrendDirection.down,
      gap < previousGap
          ? TrendTone.good
          : gap > previousGap
          ? TrendTone.bad
          : TrendTone.neutral,
    );
  }

  final double kcal;
  final TrendDirection direction;
  final TrendTone tone;
}
