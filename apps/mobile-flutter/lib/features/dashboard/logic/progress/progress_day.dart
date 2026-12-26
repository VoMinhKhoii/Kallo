import '../../../../models/profile/heatmap.dart';
import '../../../logging/logic/meal_utils.dart' show partialDayFraction;
import 'day_span.dart';

enum DayMark { onTarget, under, over }

abstract final class TargetBand {
  static const double low = partialDayFraction;
  static const double high = 1.15;
}

DayMark? markOf(HeatmapCell cell) {
  switch (cell.status) {
    case HeatmapCellStatus.future:
    case HeatmapCellStatus.outside:
    case HeatmapCellStatus.unlogged:
      return null;
    case HeatmapCellStatus.partial:
      return DayMark.under;
    case HeatmapCellStatus.logged:
      final ratio = cell.ratio;
      if (ratio == null) return null;
      if (ratio > TargetBand.high) return DayMark.over;
      return ratio >= TargetBand.low ? DayMark.onTarget : DayMark.under;
  }
}

class ProgressDay {
  ProgressDay(this.cell, {required this.today})
    : date = utcDay(cell.date),
      _mark = markOf(cell);

  final HeatmapCell cell;
  final DateTime today;
  final DateTime date;
  final DayMark? _mark;

  bool get isToday => date == today;

  bool get unconfirmed => cell.status == HeatmapCellStatus.partial && !isToday;

  bool get skipped => unconfirmed && cell.skipped;

  DayMark? get mark => isToday ? null : _mark;

  bool get logged =>
      cell.status == HeatmapCellStatus.logged ||
      cell.status == HeatmapCellStatus.partial;

  bool get waiting => unconfirmed && !cell.skipped;

  bool get readable => logged && cell.calories != null;
}
