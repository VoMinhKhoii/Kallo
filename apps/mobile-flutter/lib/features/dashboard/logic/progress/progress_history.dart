import '../../../../models/profile/heatmap.dart';
import '../../../../models/profile/weight.dart';
import 'day_span.dart';
import 'progress_day.dart';
import 'weight_trend.dart';

typedef ProgressArchive = ({HeatmapData heatmap, WeightSummaryData weights});

const int _baselineDays = 31;

class ProgressHistory {
  ProgressHistory({
    required String todayDate,
    required HeatmapData? heatmap,
    required WeightSummaryData? recentWeights,
    required this.olderWeights,
    this.archive,
  }) : today = utcDay(todayDate),
       goal = recentWeights?.goalDirection ?? WeightGoalDirection.flat,
       anchorKg = recentWeights?.weightPlaceholder ?? 65,
       weighIns = joinWeighIns(
         recent: recentWeights,
         older: archive?.weights ?? olderWeights,
         today: utcDay(todayDate),
       ) {
    for (final data in [archive?.heatmap, heatmap]) {
      for (final cell in data?.cells.expand((row) => row) ?? <HeatmapCell>[]) {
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
  final ProgressArchive? archive;
  final List<WeighIn> weighIns;
  final Map<DateTime, ProgressDay> _days = {};

  ProgressDay? operator [](DateTime date) => _days[date];

  late final List<ProgressDay> waiting =
      _days.values
          .where((day) => day.waiting && !day.date.isBefore(_ninetyFrom))
          .toList()
        ..sort((a, b) => b.date.compareTo(a.date));

  late final DateTime _ninetyFrom = shiftDay(today, 1 - kProgressDays);

  late final DateTime _covered =
      archive == null ? _ninetyFrom : shiftDay(today, 1 - kArchiveDays);

  late final DateTime? _firstRecord = _findFirstRecord();

  DateTime? _findFirstRecord() {
    final dates = [
      for (final day in _days.values)
        if (day.logged) day.date,
      if (weighIns.isNotEmpty) weighIns.first.date,
    ];
    return dates.isEmpty ? null : dates.reduce((a, b) => a.isBefore(b) ? a : b);
  }

  bool get _mayReachFurther =>
      archive == null &&
      (_firstRecord?.isBefore(shiftDay(_ninetyFrom, _baselineDays)) ?? false);

  List<DaySpan> spans(ProgressView view) {
    final loaded = progressSpans(
      view,
      today: today,
      firstRecord: _firstRecord,
      covered: _covered,
    );
    return [...loaded, if (_mayReachFurther) spanBefore(view, loaded.last)];
  }

  bool covers(DaySpan span) => !span.first.isBefore(_covered);

  int count(DaySpan span, DayMark mark) =>
      span.days.where((date) => _days[date]?.mark == mark).length;

  WeightPage weightPage(ProgressView view, DaySpan span) => WeightPage(
    weighIns:
        view == ProgressView.month
            ? weighIns
            : weighIns.where((w) => !w.date.isBefore(span.first)).toList(),
    span: span,
    goal: goal,
  );

  bool recentCovers(DaySpan span) =>
      !span.first.isBefore(shiftDay(today, 1 - kRecentWeightDays));

  bool knowsStartOf(ProgressView view, DaySpan span) {
    if (archive != null) return true;
    if (view == ProgressView.ninetyDays) return olderWeights != null;
    if (weighIns.any((w) => w.date.isBefore(span.first))) return true;
    return olderWeights != null &&
        !span.first.isBefore(shiftDay(_ninetyFrom, _baselineDays));
  }
}
