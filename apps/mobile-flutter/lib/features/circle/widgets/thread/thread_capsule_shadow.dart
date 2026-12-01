import 'package:flutter/widgets.dart';

import '../../../../shared/widgets/panes/detail_pane.dart';
import '../../../../shell/nav/over_shell/nav_column_shadow.dart';
import '../../../../shell/window/window_layout.dart';

/// Redraws, over a thread painted above the tab shell, the part of the side
/// capsule's shadow that the thread covers ([NavColumnShadow]).
///
/// Beside the feed, and in one column beside a control column, the thread is
/// still a route above the tab shell, so its surface is painted over the
/// capsule's shadow where the shadow reaches past the column. Where the
/// window has no column the thread covers the capsule too, and nothing is
/// drawn; with no shell beneath (a cold deep link) the capsule is not there
/// to follow, and nothing is drawn either.
class ThreadCapsuleShadow extends StatelessWidget {
  const ThreadCapsuleShadow({super.key, required this.child});

  final Widget child;

  @override
  Widget build(BuildContext context) => NavColumnShadow(
    show: DetailPane.of(context) || WindowLayout.of(context).hasControlColumn,
    child: child,
  );
}
