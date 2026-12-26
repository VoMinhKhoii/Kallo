import 'dart:ui';

import '../../../logic/progress/day_span.dart';
import '../../../logic/progress/square_grid.dart';
import '../../../logic/progress/weight_trend.dart';
import '../page/progress_metrics.dart';

class WeightScale {
  const WeightScale({
    required this.span,
    required this.width,
    required this.gutter,
    required this.axis,
    this.grid,
  });

  static const double _leadIn = 6;
  static const double _leadOut = 8;

  final DaySpan span;
  final double width;
  final double gutter;
  final KgAxis axis;
  final SquareGrid? grid;

  double xOf(DateTime day) =>
      grid?.xOf(day) ??
      gutter +
          _leadIn +
          daysFrom(span.first, day) /
              (span.length - 1) *
              (width - gutter - _leadIn - _leadOut);

  double yOf(double kg) =>
      ProgressMetrics.plotTop +
      (1 - (kg - axis.low) / (axis.rows * axis.step)) *
          ProgressMetrics.plotHeight;

  Offset pointOf(WeighIn weighIn) => Offset(xOf(weighIn.date), yOf(weighIn.kg));

  Iterable<double> get rows =>
      Iterable.generate(axis.rows + 1, (row) => axis.low + row * axis.step);

  WeighIn? nearest(List<WeighIn> points, double x) =>
      points.isEmpty
          ? null
          : points.reduce(
            (a, b) => (xOf(b.date) - x).abs() < (xOf(a.date) - x).abs() ? b : a,
          );
}
