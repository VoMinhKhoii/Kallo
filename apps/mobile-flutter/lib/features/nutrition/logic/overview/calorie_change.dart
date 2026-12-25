import '../../../../shared/widgets/badges/trend_badge.dart';

const int kSteadyKcal = 50;

class CalorieChange {
  const CalorieChange._(this.kcal, this.direction, this.tone);

  factory CalorieChange({
    required double average,
    required double previous,
    required double? target,
  }) {
    final change = average - previous;
    if (change.abs().round() < kSteadyKcal || target == null || target <= 0) {
      return CalorieChange._(
        change.abs(),
        TrendDirection.flat,
        TrendTone.neutral,
      );
    }
    final closer =
        ((previous - target).abs() - (average - target).abs()).round();
    return CalorieChange._(
      change.abs(),
      change > 0 ? TrendDirection.up : TrendDirection.down,
      closer > 0
          ? TrendTone.good
          : closer < 0
          ? TrendTone.bad
          : TrendTone.neutral,
    );
  }

  final double kcal;
  final TrendDirection direction;
  final TrendTone tone;
}
