import '../../../../models/profile/heatmap.dart';
import '../../../../models/profile/weight.dart';
import 'day_span.dart';
import 'progress_day.dart';
import 'weight_trend.dart';

typedef ProgressArchive = ({HeatmapData heatmap, WeightSummaryData weights});

const int kBaselineDays = 31;

class ProgressHistory {
  ProgressHistory({
    required String todayDate,
    required HeatmapData? heatmap,
    required WeightSummaryData? recentWeights,
    required this.olderWeights,
    this.archive,
    this.archiveFailed = false,
    Set<String> skipped = const {},
  }) : today = utcDay(todayDate),
       goal = recentWeights?.goalDirection ?? WeightGoalDirection.flat,
       anchorKg = recentWeights?.weightPlaceholder ?? 65,
       currentKg = recentWeights?.currentWeight,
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
        final day = ProgressDay(
          skipped.contains(cell.date) ? cell.copyWith(skipped: true) : cell,
          today: today,
        );
        _days[day.date] = day;
      }
    }
  }

  final DateTime today;
  final WeightGoalDirection goal;
  final double anchorKg;
  final double? currentKg;
  final WeightSummaryData? olderWeights;
  final ProgressArchive? archive;
  final bool archiveFailed;
  final List<WeighIn> weighIns;
  final Map<DateTime, ProgressDay> _days = {};

  ProgressDay? operator [](DateTime date) => _days[date];

  List<ProgressDay> waitingIn(DaySpan span) => [
    for (final date in span.days.toList().reversed)
      if (_days[date] case final day? when day.waiting) day,
  ];

  late final DateTime _ninetyFrom = shiftDay(today, 1 - kProgressDays);

  late final DateTime _archiveFrom = shiftDay(today, 1 - kArchiveDays);

  late final DateTime? _firstRecord = _findFirstRecord();

  DateTime? _findFirstRecord() {
    final dates = [
      for (final day in _days.values)
        if (day.logged) day.date,
      if (weighIns.isNotEmpty) weighIns.first.date,
    ];
    return dates.isEmpty ? null : dates.reduce((a, b) => a.isBefore(b) ? a : b);
  }

  List<DaySpan> spans(ProgressView view) {
    final loaded = _loadedSpans(view);
    final pending = pendingSpan(view);
    return [...loaded, if (pending != null) pending];
  }

  DaySpan? pendingSpan(ProgressView view) {
    if (archive != null) return null;
    final next = spanBefore(view, _loadedSpans(view).last);
    final runsToTheEdge =
        _firstRecord?.isBefore(shiftDay(_ninetyFrom, kBaselineDays)) ?? false;
    final waits = runsToTheEdge && next.first.isBefore(_ninetyFrom);
    return waits || archiveFailed ? next : null;
  }

  List<DaySpan> _loadedSpans(ProgressView view) => progressSpans(
    view,
    today: today,
    firstRecord: _firstRecord,
    covered: archive == null ? _ninetyFrom : _archiveFrom,
  );

  int count(DaySpan span, DayMark mark) =>
      span.days.where((date) => _days[date]?.mark == mark).length;

  DateTime _lineFrom(ProgressView view, DaySpan span) =>
      view == ProgressView.month
          ? shiftDay(span.first, -kBaselineDays)
          : span.first;

  WeightPage weightPage(ProgressView view, DaySpan span) => WeightPage(
    weighIns: weighIns,
    span: span,
    goal: goal,
    lineFrom: _lineFrom(view, span),
    currentKg: span.contains(today) ? currentKg : null,
  );

  bool recentCovers(DaySpan span) =>
      !span.first.isBefore(shiftDay(today, 1 - kRecentWeightDays));

  DateTime? get _weightsFrom =>
      archive != null
          ? _archiveFrom
          : olderWeights != null
          ? _ninetyFrom
          : null;

  bool knowsStartOf(ProgressView view, DaySpan span) {
    final from = _weightsFrom;
    return weightPage(view, span).before != null ||
        from != null && !_lineFrom(view, span).isBefore(from);
  }
}
