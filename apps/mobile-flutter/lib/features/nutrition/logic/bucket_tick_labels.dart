import '../../../shared/regional/regional.dart';

const int _denseWeekAxis = 8;

String bucketLabel(String startDate, String unit, Regional regional) {
  final d = DateTime.tryParse(startDate);
  if (d == null) return '';
  return unit == 'week' ? regional.axisDay(d) : regional.weekdayInitial(d);
}

List<String> buildBucketTickLabels(
  List<String> startDates,
  String unit,
  Regional regional,
) {
  if (unit != 'week' || startDates.length <= _denseWeekAxis) {
    return [for (final date in startDates) bucketLabel(date, unit, regional)];
  }
  final months = [
    for (final date in startDates)
      regional.monthName(DateTime.parse(date).month),
  ];
  return [
    for (final (i, month) in months.indexed)
      i > 0 && month == months[i - 1] ? '' : month,
  ];
}
