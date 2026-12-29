import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/widgets.dart';

import '../../../../shared/widgets/feedback/sliver_centered_state.dart';
import '../../../../shared/widgets/panes/two_pane_scaffold.dart';
import 'section_state.dart';

/// A failed bundle has one retry target, in the same pane as the day card.
class DashboardFailure extends StatelessWidget {
  const DashboardFailure({
    super.key,
    required this.busy,
    required this.onRetry,
  });
  final bool busy;
  final VoidCallback onRetry;

  @override
  Widget build(BuildContext context) {
    final page = CustomScrollView(
      primary: false,
      slivers: [
        SliverCenteredState(
          padding: EdgeInsets.only(
            bottom: MediaQuery.paddingOf(context).bottom,
          ),
          child: SectionState(
            compact: SliverCenteredState.compactPage(context),
            message: tr('dashboard.todayLoadError'),
            actionLabel: tr('dashboard.retry'),
            busy: busy,
            onAction: onRetry,
          ),
        ),
      ],
    );
    return TwoPaneScaffold(
      single: page,
      far: page,
      near: const SizedBox.shrink(),
    );
  }
}
