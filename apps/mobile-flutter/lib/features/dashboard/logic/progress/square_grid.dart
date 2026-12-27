import 'dart:ui';

import 'day_span.dart';

class SquareGrid {
  SquareGrid({
    required this.width,
    required this.gutter,
    required this.span,
    required this.weekStart,
  }) : _firstWeek = shiftDay(span.first, -weekdaySlot(span.first, weekStart));

  static const double gap = 3;
  static const int columns = 14;
  static const double minGutter = 27;

  final double width;
  final double gutter;
  final DaySpan span;
  final int weekStart;
  final DateTime _firstWeek;

  double get step => (width - gutter + gap) / columns;
  double get side => step - gap;
  static double rowStepFor(double width) => (width - minGutter + gap) / columns;

  double get rowStep => rowStepFor(width);
  double get height => 7 * rowStep - gap;

  double get left =>
      gutter + (columns - 1 - daysFrom(_firstWeek, span.last) ~/ 7) * step;

  Rect rectOf(DateTime day) {
    final slot = daysFrom(_firstWeek, day);
    return Rect.fromLTWH(
      left + slot ~/ 7 * step,
      slot % 7 * rowStep,
      side,
      side,
    );
  }

  DateTime? dayAt(Offset point) {
    final column = ((point.dx - left + gap / 2) / step).floor();
    final row = ((point.dy + gap / 2) / rowStep).floor();
    if (column < 0 || row < 0 || row > 6) return null;
    final day = shiftDay(_firstWeek, column * 7 + row);
    return span.contains(day) ? day : null;
  }

  double xOf(DateTime day) =>
      left + daysFrom(_firstWeek, day) / 7 * step + gap / 2;

  List<({DateTime month, double x})> get monthStarts => [
    for (final day in span.days)
      if (day.day == 1) (month: day, x: rectOf(day).left),
  ];
}
