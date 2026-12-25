import '../../../../models/profile/heatmap.dart';
import '../../../../models/profile/weight.dart';
import 'day_span.dart';
import 'progress_day.dart';
import 'weight_trend.dart';

class ProgressHistory {
  ProgressHistory({
    required String todayDate,
    required HeatmapData? heatmap,
    required WeightSummaryData? recentWeights,
    required this.olderWeights,
  }) : today = utcDay(todayDate),
       goal = recentWeights?.goalDirection ?? WeightGoalDirection.flat,
       anchorKg = recentWeights?.weightPlaceholder ?? 65,
       weighIns = joinWeighIns(
         recent: recentWeights,
         older: olderWeights,
         today: utcDay(todayDate),
       ) {
    for (final row in heatmap?.cells ?? const <List<HeatmapCell>>[]) {
      for (final cell in row) {
        if (cell.status == HeatmapCellStatus.outside ||
            cell.status == HeatmapCellStatus.future) {
          continue;
        }
        final day = ProgressDay(cell, today: today);
        _days[day.date] = day;
      }
    }
  }

  final DateTime today;
  final WeightGoalDirection goal;
  final double anchorKg;
  final WeightSummaryData? olderWeights;
  final List<WeighIn> weighIns;
  final Map<DateTime, ProgressDay> _days = {};

  ProgressDay? operator [](DateTime date) => _days[date];

  late final List<ProgressDay> waiting =
      _days.values.where((day) => day.waiting).toList()
        ..sort((a, b) => b.date.compareTo(a.date));

  DateTime? get _firstRecord {
    final dates = [
      for (final day in _days.values)
        if (day.logged) day.date,
      if (weighIns.isNotEmpty) weighIns.first.date,
    ];
    return dates.isEmpty ? null : dates.reduce((a, b) => a.isBefore(b) ? a : b);
  }

  List<DaySpan> spans(ProgressView view) =>
      progressSpans(view, today: today, firstRecord: _firstRecord);

  int count(DaySpan span, DayMark mark) =>
      span.days.where((date) => _days[date]?.mark == mark).length;

  WeightPage weightPage(DaySpan span) =>
      WeightPage(weighIns: weighIns, span: span, goal: goal);

  bool recentCovers(DaySpan span) =>
      !span.first.isBefore(shiftDay(today, 1 - kRecentWeightDays));

  bool hasWeightsFor(DaySpan span) =>
      olderWeights != null ||
      weighIns.any((weighIn) => weighIn.date.isBefore(span.first));
}
