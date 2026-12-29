import 'package:flutter/foundation.dart';

import 'regional.dart';

@visibleForTesting
DateTime Function() regionalNow = DateTime.now;

const List<String> _enWeekdays = [
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
  'Sunday',
];
const List<String> _enMonths = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];
const List<String> _viWeekdays = [
  'Thứ Hai',
  'Thứ Ba',
  'Thứ Tư',
  'Thứ Năm',
  'Thứ Sáu',
  'Thứ Bảy',
  'Chủ Nhật',
];

String _enMonth(DateTime d) => _enMonths[d.month - 1];
String _enMonthShort(DateTime d) => _enMonth(d).substring(0, 3);
String _enWeekday(DateTime d) => _enWeekdays[d.weekday - 1];

int? _otherYear(DateTime d, DateTime? now) =>
    d.year == (now ?? regionalNow()).year ? null : d.year;

extension RegionalDates on Regional {
  String fullDay(DateTime d, {DateTime? now}) {
    final year = _otherYear(d, now);
    if (isVietnamese) {
      final day = '${_viWeekdays[d.weekday - 1]}, ${d.day} tháng ${d.month}';
      return year == null ? day : '$day, $year';
    }
    return '${_enWeekday(d)}, ${_enDay(_enMonth(d), d.day, year)}';
  }

  String day(DateTime d, {DateTime? now}) {
    final name =
        !isVietnamese
            ? _enWeekday(d).substring(0, 3)
            : d.weekday == DateTime.sunday
            ? 'CN'
            : 'Thứ ${d.weekday + 1}';
    return '$name, ${_short(d, _otherYear(d, now))}';
  }

  String shortDay(DateTime d, {DateTime? now}) => _short(d, _otherYear(d, now));

  String axisDay(DateTime d) => _short(d);

  String datedDay(DateTime d) => _short(d, d.year);

  String month(DateTime d) =>
      isVietnamese ? '${d.month}/${d.year}' : '${_enMonthShort(d)} ${d.year}';

  String monthName(int month) =>
      isVietnamese ? 'Th$month' : _enMonths[month - 1].substring(0, 3);

  String monthSpan(DateTime start, DateTime end) {
    if (start.year != end.year) return '${month(start)} – ${month(end)}';
    if (start.month == end.month) return month(end);
    return '${isVietnamese ? start.month : _enMonthShort(start)} – '
        '${month(end)}';
  }

  String range(DateTime start, DateTime end, {DateTime? now}) {
    if (start.year != end.year) {
      return '${_short(start, start.year)} – ${_short(end, end.year)}';
    }
    final year = _otherYear(end, now);
    if (start.month == end.month && start.day == end.day) {
      return _short(end, year);
    }
    if (isVietnamese || start.month != end.month) {
      return '${_short(start)} – ${_short(end, year)}';
    }
    if (monthFirst) {
      final days = '${_enMonthShort(end)} ${start.day} – ${end.day}';
      return year == null ? days : '$days, $year';
    }
    return '${start.day} – ${_short(end, year)}';
  }

  String weekday(DateTime d) {
    if (!isVietnamese) return _enWeekday(d).substring(0, 3);
    return d.weekday == DateTime.sunday ? 'CN' : 'T${d.weekday + 1}';
  }

  String weekdayInitial(DateTime d) =>
      isVietnamese ? weekday(d) : _enWeekday(d).substring(0, 1);

  String time(DateTime at) {
    final minute = '${at.minute}'.padLeft(2, '0');
    if (!clock12) return '${'${at.hour}'.padLeft(2, '0')}:$minute';
    final hour = at.hour % 12 == 0 ? 12 : at.hour % 12;
    final half =
        at.hour < 12
            ? (isVietnamese ? 'SA' : 'AM')
            : (isVietnamese ? 'CH' : 'PM');
    return '$hour:$minute\u00a0$half';
  }

  String _short(DateTime d, [int? year]) {
    if (!isVietnamese) return _enDay(_enMonthShort(d), d.day, year);
    return year == null ? '${d.day}/${d.month}' : '${d.day}/${d.month}/$year';
  }

  String _enDay(String month, int day, int? year) {
    if (monthFirst) return year == null ? '$month $day' : '$month $day, $year';
    return year == null ? '$day $month' : '$day $month $year';
  }
}
