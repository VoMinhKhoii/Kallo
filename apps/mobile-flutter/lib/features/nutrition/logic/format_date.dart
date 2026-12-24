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
  var previous = '';
  return [
    for (final date in startDates)
      () {
        final d = DateTime.tryParse(date);
        final month = d == null ? '' : regional.monthName(d);
        if (month == previous) return '';
        previous = month;
        return month;
      }(),
  ];
}
