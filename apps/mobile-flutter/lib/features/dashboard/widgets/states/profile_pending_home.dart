import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/widgets.dart';

import '../../../../shared/logic/display_format.dart';
import '../../../../shared/widgets/feedback/adjacent_retry.dart';
import '../../../../shared/widgets/panes/pane_insets.dart';
import '../../../../shared/widgets/panes/pane_slot.dart';
import '../../../../shared/widgets/panes/two_pane_scaffold.dart';
import '../../../../shared/widgets/surface/kallo_screen.dart';
import '../../../../shared/widgets/typography/section_header_row.dart';
import '../../logic/dashboard_spacing.dart';
import '../chrome/dashboard_frame.dart';
import '../chrome/dashboard_header.dart';
import '../today/today_dials.dart';
import 'pending_week.dart';

class ProfilePendingHome extends StatelessWidget {
  const ProfilePendingHome({
    super.key,
    required this.showError,
    required this.busy,
    required this.onRetry,
  });

  final bool showError;
  final bool busy;
  final VoidCallback onRetry;

  @override
  Widget build(BuildContext context) {
    final children = [
      if (showError)
        Align(
          alignment: AlignmentDirectional.centerStart,
          child: AdjacentRetry(
            message: tr('settings.identity.loadError'),
            busy: busy,
            onRetry: onRetry,
          ),
        ),
      PendingWeek(todayDate: todayDateString()),
      SectionHeaderRow(title: tr('dashboard.today')),
      const SizedBox(height: DashboardSpacing.block),
      const TodayDials.unavailable(),
    ];
    return Screen(
      glow: true,
      bottom: false,
      bounded: true,
      child: DashboardFrame(
        header: const DashboardHeader(),
        child: TwoPaneScaffold(
          single: _PendingScroll(
            slot: PaneSlot.single,
            top: 8,
            children: children,
          ),
          far: _PendingScroll(slot: PaneSlot.far, children: children),
          near: const SizedBox.shrink(),
        ),
      ),
    );
  }
}

class _PendingScroll extends StatelessWidget {
  const _PendingScroll({
    required this.slot,
    required this.children,
    this.top = 0,
  });

  final PaneSlot slot;
  final List<Widget> children;
  final double top;

  @override
  Widget build(BuildContext context) => SingleChildScrollView(
    padding: paneInsets(
      context,
      slot: slot,
      top: top,
      bottom: MediaQuery.paddingOf(context).bottom,
    ),
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: children,
    ),
  );
}
