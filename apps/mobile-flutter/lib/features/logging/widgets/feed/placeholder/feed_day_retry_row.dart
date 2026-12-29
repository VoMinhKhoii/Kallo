import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/material.dart';

import '../../../../../shared/widgets/feedback/adjacent_retry.dart';
import '../../../../../shared/widgets/panes/pane_insets.dart';
import '../../../../../shared/widgets/panes/pane_slot.dart';

class FeedDayRetryRow extends StatelessWidget {
  const FeedDayRetryRow({super.key, required this.busy, required this.onRetry});

  final bool busy;
  final VoidCallback onRetry;

  @override
  Widget build(BuildContext context) => Padding(
    padding: paneInsets(context, slot: PaneSlot.near),
    child: Align(
      alignment: AlignmentDirectional.centerStart,
      child: AdjacentRetry(
        message: tr('dashboard.adherenceHeatmap.dayDialog.loadError'),
        busy: busy,
        onRetry: onRetry,
      ),
    ),
  );
}
