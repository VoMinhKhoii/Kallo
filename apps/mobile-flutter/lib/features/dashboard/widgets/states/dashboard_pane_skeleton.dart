import '../../../../shared/widgets/panes/pane_insets.dart';
import '../../../../shared/widgets/panes/pane_slot.dart';
import 'package:flutter/widgets.dart';
import '../../../../shared/widgets/feedback/kallo_refresh.dart';
import '../../../../shared/widgets/panes/two_pane_scaffold.dart';
import '../progress/page/progress_skeleton.dart';

/// Loading previews the same independent panes as the loaded dashboard.
/// A one-column window shows [single], the full-page silhouette.
class DashboardPaneSkeleton extends StatelessWidget {
  const DashboardPaneSkeleton({
    super.key,
    required this.onRefresh,
    required this.single,
    required this.day,
  });
  final Future<void> Function() onRefresh;
  final Widget single;
  final List<Widget> day;
  @override
  Widget build(BuildContext context) {
    Widget pane(bool near, List<Widget> children) => KalloRefreshableScroll(
      onRefresh: onRefresh,
      slivers:
          (bottom) => [
            SliverPadding(
              padding: paneInsets(
                context,
                slot: near ? PaneSlot.near : PaneSlot.far,
                bottom: bottom,
              ),
              sliver: SliverList(delegate: SliverChildListDelegate(children)),
            ),
          ],
    );
    return TwoPaneScaffold(
      single: single,
      far: pane(false, day),
      near: pane(true, const [ProgressSkeleton()]),
    );
  }
}
