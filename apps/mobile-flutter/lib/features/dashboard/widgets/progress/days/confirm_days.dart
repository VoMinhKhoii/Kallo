import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../../../shared/widgets/toast/top_toast.dart';
import '../../../data/dashboard_providers.dart';
import '../../../data/skipped_days.dart';
import '../../../logic/progress/progress_day.dart';
import '../../heatmap/awaiting_day_sheet.dart';

void confirmDays(
  BuildContext context, {
  required DashboardArgs args,
  required List<ProgressDay> days,
}) {
  final scope = ProviderScope.containerOf(context, listen: false);

  Future<void> skip(String date) async {
    if (await skipDay(scope, args: args, date: date) || !context.mounted) {
      return;
    }
    showTopToast(
      context,
      tr('dashboard.adherenceHeatmap.dayDialog.skipError'),
      variant: TopToastVariant.error,
    );
  }

  showAwaitingDaySheet(
    context,
    args: args,
    cells: [for (final day in days) day.cell],
    onSkip: (cell) => skip(cell.date),
  );
}
