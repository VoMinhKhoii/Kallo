import '../../../models/profile/heatmap.dart';
import '../../logging/logic/timeline_utils.dart';

const List<String> _months = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

String _lastShownDay(List<HeatmapCell> days) {
  final first = days.first.date;
  final yearEnd = '${first.substring(0, 4)}-12-31';
  if (first.endsWith('-01-01') && days.last.date.compareTo(yearEnd) >= 0) {
    return yearEnd;
  }
  return days
      .lastWhere(
        (cell) => cell.status != HeatmapCellStatus.future,
        orElse: () => days.first,
      )
      .date;
}

HeatmapData startHeatmapWeeksOn(HeatmapData data, int weekStart) {
  if (weekStart == 1) return data;
  final days = [
    for (final row in data.cells)
      for (final cell in row)
        if (cell.status != HeatmapCellStatus.outside) cell,
  ]..sort((a, b) => a.date.compareTo(b.date));
  if (days.isEmpty) return data;

  final byDate = {for (final cell in days) cell.date: cell};
  final first = days.first.date;
  final last = _lastShownDay(days);
  String floorToWeek(String date) =>
      addDays(date, -weekdayIndex(dateStringToDate(date), weekStart));
  final start = floorToWeek(first);
  final weeks = calendarDaysBetween(start, floorToWeek(last)) ~/ 7 + 1;

  HeatmapCell cellOn(String date) =>
      byDate[date] ??
      HeatmapCell(
        date: date,
        ratio: null,
        consumedRatio: null,
        calories: null,
        status:
            date.compareTo(first) < 0
                ? HeatmapCellStatus.outside
                : HeatmapCellStatus.future,
      );

  final spans = <String, ({int month, int from, int to})>{};
  for (var i = 0; i <= calendarDaysBetween(first, last); i++) {
    final date = addDays(first, i);
    final week = calendarDaysBetween(start, date) ~/ 7;
    final from = spans[date.substring(0, 7)]?.from ?? week;
    spans[date.substring(0, 7)] = (
      month: dateStringToDate(date).month,
      from: from,
      to: week,
    );
  }
  return HeatmapData(
    cells: [
      for (var day = 0; day < 7; day++)
        [
          for (var week = 0; week < weeks; week++)
            cellOn(addDays(start, week * 7 + day)),
        ],
    ],
    monthHeaders: [
      for (final span in spans.values)
        HeatmapMonthHeader(
          month: _months[span.month - 1],
          monthIndex: span.month,
          startColumn: span.from,
          span: span.to - span.from + 1,
        ),
    ],
  );
}
