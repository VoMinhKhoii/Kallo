import 'package:flutter/widgets.dart';

import '../../../data/dashboard_providers.dart';
import '../../../logic/progress/day_span.dart';
import '../../../logic/progress/progress_day.dart';
import '../../heatmap/awaiting_day_sheet.dart';

void confirmDays(
  BuildContext context, {
  required DashboardArgs args,
  required List<ProgressDay> days,
  required List<DaySpan> spans,
  required PageController pager,
}) {
  final walks = days.length > 1;
  void bringUp(DateTime day) {
    if (!pager.hasClients) return;
    final page = spans.indexWhere((span) => span.contains(day));
    if (page >= 0 && page != pager.page?.round()) pager.jumpToPage(page);
  }

  if (walks) bringUp(days.first.date);
  showAwaitingDaySheet(
    context,
    args: args,
    cells: [for (final day in days) day.cell],
    onDay: walks ? (cell) => bringUp(utcDay(cell.date)) : null,
    onDone: walks ? () => bringUp(spans.first.last) : null,
  );
}
