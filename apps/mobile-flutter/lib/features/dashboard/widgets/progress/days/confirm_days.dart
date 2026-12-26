import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../../../shared/widgets/toast/top_toast.dart';
import '../../../data/dashboard_providers.dart';
import '../../../data/skipped_days.dart';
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

  Future<void> skip(String date) async {
    final scope = ProviderScope.containerOf(context, listen: false);
    if (await skipDay(scope, args: args, date: date) || !context.mounted) {
      return;
    }
    showTopToast(
      context,
      tr('dashboard.adherenceHeatmap.dayDialog.skipError'),
      variant: TopToastVariant.error,
    );
  }

  if (walks) bringUp(days.first.date);
  showAwaitingDaySheet(
    context,
    args: args,
    cells: [for (final day in days) day.cell],
    onSkip: (cell) => skip(cell.date),
    onDay: walks ? (cell) => bringUp(utcDay(cell.date)) : null,
    onDone: walks ? () => bringUp(spans.first.last) : null,
  );
}
