enum ProgressView { month, ninetyDays }

const int kProgressDays = 90;
const int kArchiveDays = 371;
const int kProgressMonths = 12;

DateTime utcDay(String iso) {
  final parsed = DateTime.parse(iso);
  return DateTime.utc(parsed.year, parsed.month, parsed.day);
}

DateTime shiftDay(DateTime day, int by) =>
    DateTime.utc(day.year, day.month, day.day + by);

int daysFrom(DateTime start, DateTime end) => end.difference(start).inDays;

int weekdaySlot(DateTime day, int weekStart) => (day.weekday - weekStart) % 7;

class DaySpan {
  const DaySpan(this.first, this.last);

  factory DaySpan.monthOf(DateTime day) => DaySpan(
    DateTime.utc(day.year, day.month),
    DateTime.utc(day.year, day.month + 1, 0),
  );

  final DateTime first;
  final DateTime last;

  int get length => daysFrom(first, last) + 1;

  Iterable<DateTime> get days sync* {
    for (var i = 0; i < length; i++) {
      yield shiftDay(first, i);
    }
  }

  bool contains(DateTime day) => !day.isBefore(first) && !day.isAfter(last);

  @override
  bool operator ==(Object other) =>
      other is DaySpan && other.first == first && other.last == last;

  @override
  int get hashCode => Object.hash(first, last);
}

DaySpan spanBefore(ProgressView view, DaySpan span) => switch (view) {
  ProgressView.month => DaySpan.monthOf(shiftDay(span.first, -1)),
  ProgressView.ninetyDays => DaySpan(
    shiftDay(span.first, -kProgressDays),
    shiftDay(span.first, -1),
  ),
};

List<DaySpan> progressSpans(
  ProgressView view, {
  required DateTime today,
  required DateTime? firstRecord,
  required DateTime covered,
}) {
  final spans = [
    view == ProgressView.month
        ? DaySpan.monthOf(today)
        : DaySpan(shiftDay(today, 1 - kProgressDays), today),
  ];
  while (firstRecord != null && spans.length < kProgressMonths) {
    final earlier = spanBefore(view, spans.last);
    if (earlier.first.isBefore(covered) || earlier.last.isBefore(firstRecord)) {
      break;
    }
    spans.add(earlier);
  }
  return spans;
}
