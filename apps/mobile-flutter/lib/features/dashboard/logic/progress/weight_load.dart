import 'day_span.dart';
import 'progress_history.dart';

enum WeightLoad { ready, settling, loading, failed }

WeightLoad weightLoadFor(
  ProgressHistory history,
  ProgressView view,
  DaySpan span, {
  required bool olderFailed,
}) {
  if (history.knowsStartOf(view, span)) return WeightLoad.ready;
  final drawable =
      history.archive != null ||
      history.olderWeights != null ||
      (span == DaySpan.monthOf(history.today) || history.recentCovers(span)) &&
          history.weightPage(view, span).points.isNotEmpty;
  if (drawable) return WeightLoad.settling;
  return olderFailed ? WeightLoad.failed : WeightLoad.loading;
}
