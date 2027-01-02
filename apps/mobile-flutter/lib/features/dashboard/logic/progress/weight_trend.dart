import '../../../../models/profile/weight.dart';
import '../../../../models/trend.dart';
import 'day_span.dart';

const int kRecentWeightDays = 30;

const double _steadyKg = 0.25;
const double _maintainKg = 0.5;

typedef WeighIn = ({DateTime date, double kg});

List<WeighIn> weighInsOf(WeightSummaryData? summary) {
  if (summary == null || summary.weights.length != summary.weightDates.length) {
    return const [];
  }
  return [
    for (var i = 0; i < summary.weights.length; i++)
      (date: utcDay(summary.weightDates[i]), kg: summary.weights[i]),
  ];
}

List<WeighIn> joinWeighIns({
  required WeightSummaryData? recent,
  required WeightSummaryData? older,
  required DateTime today,
}) {
  final cutoff = shiftDay(today, 1 - kRecentWeightDays);
  return [
    ...weighInsOf(older).where((w) => w.date.isBefore(cutoff)),
    ...weighInsOf(recent),
  ];
}

class WeightChange {
  const WeightChange._(this.kg, this.direction, this.tone);

  factory WeightChange(double raw, WeightGoalDirection goal) {
    final kg = (raw * 10).round() / 10;
    final steady = kg.abs() < _steadyKg;
    final direction =
        steady
            ? TrendDirection.flat
            : kg < 0
            ? TrendDirection.down
            : TrendDirection.up;
    final TrendTone tone;
    if (goal == WeightGoalDirection.flat) {
      tone = kg.abs() <= _maintainKg ? TrendTone.good : TrendTone.bad;
    } else if (steady) {
      tone = TrendTone.neutral;
    } else {
      final toward = (goal == WeightGoalDirection.up) == (kg > 0);
      tone = toward ? TrendTone.good : TrendTone.bad;
    }
    return WeightChange._(kg.abs(), direction, tone);
  }

  final double kg;
  final TrendDirection direction;
  final TrendTone tone;
}

class WeightPage {
  WeightPage({
    required List<WeighIn> weighIns,
    required DaySpan span,
    required WeightGoalDirection goal,
    required DateTime lineFrom,
    this.currentKg,
  }) : lastKnown =
           weighIns.where((w) => w.date.isBefore(span.first)).lastOrNull,
       points = [
         for (final w in weighIns)
           if (span.contains(w.date)) w,
       ] {
    before = lastKnown?.date.isBefore(lineFrom) ?? true ? null : lastKnown;
    final line = this.line;
    final newest = points.lastOrNull?.kg;
    change =
        newest == null || line.length < 2 || (currentKg ?? newest) != newest
            ? null
            : WeightChange(line.last.kg - line.first.kg, goal);
  }

  final double? currentKg;
  final WeighIn? lastKnown;
  final List<WeighIn> points;
  late final WeighIn? before;
  late final WeightChange? change;

  List<WeighIn> get line => [if (before != null) before!, ...points];

  KgAxis axis(double anchorKg) => kgAxisFor([
    if (points.isNotEmpty)
      for (final weighIn in line) weighIn.kg,
  ], fallback: lastKnown?.kg ?? anchorKg);

  WeighIn? on(DateTime day) => points.where((w) => w.date == day).firstOrNull;
}

typedef KgAxis = ({double low, double step, int rows});

extension KgAxisRange on KgAxis {
  double get high => low + rows * step;
}

KgAxis kgAxisFor(List<double> values, {required double fallback}) {
  final shown = values.isEmpty ? [fallback - 1, fallback + 1] : values;
  final min = shown.reduce((a, b) => a < b ? a : b);
  final max = shown.reduce((a, b) => a > b ? a : b);
  double floorTo(double step) => (min / step).floorToDouble() * step;
  final step = const [
    1.0,
    2.0,
    5.0,
  ].firstWhere((s) => floorTo(s) + 3 * s >= max, orElse: () => 10);
  final low = floorTo(step);
  var rows = 2;
  while (low + rows * step < max) {
    rows++;
  }
  return (low: low, step: step, rows: rows);
}
