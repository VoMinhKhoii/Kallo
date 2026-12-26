import 'dart:math' as math;

int daysInRange({
  required ({String startDate, String endDate}) period,
  required String today,
  required DateTime? joined,
  required int loggedDays,
}) {
  final start = _utcDay(DateTime.parse(period.startDate));
  final end = _utcDay(DateTime.parse(period.endDate));
  final now = _utcDay(DateTime.parse(today));
  final last = now.isBefore(end) ? now : end;
  final joinedDay = joined == null ? start : _utcDay(joined.toLocal());
  final first = joinedDay.isAfter(start) ? joinedDay : start;
  return math.max(loggedDays, last.difference(first).inDays + 1);
}

DateTime _utcDay(DateTime day) => DateTime.utc(day.year, day.month, day.day);
