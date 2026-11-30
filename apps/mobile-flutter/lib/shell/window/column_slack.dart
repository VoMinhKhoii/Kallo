import 'dart:math' as math;

import 'package:flutter/widgets.dart';

import 'window_layout.dart';

/// How much of the system's control column the app's pages take back.
///
/// The system keeps 84pt for the column on iPhone Duo. Its own items and our
/// capsule start 8pt inside that, so a page that stopped at the system's
/// edge stood 20pt from the capsule with its usual 12pt margin, against 12pt
/// from the window's other edge. With the 8 handed back the two gaps are
/// equal, and the column is the capsule and its outer margin, no more.
const double kColumnSlack = 8;

/// Narrows the control column every page below sees by [kColumnSlack].
class ColumnSlack extends StatelessWidget {
  const ColumnSlack({super.key, required this.child});
  final Widget child;

  @override
  Widget build(BuildContext context) {
    final media = MediaQuery.of(context);
    final layout = WindowLayout.resolve(media.size, media.viewPadding);
    if (!layout.hasControlColumn) return child;
    EdgeInsets trim(EdgeInsets insets) =>
        layout.nearLeft
            ? insets.copyWith(left: math.max(0, insets.left - kColumnSlack))
            : insets.copyWith(right: math.max(0, insets.right - kColumnSlack));
    return MediaQuery(
      data: media.copyWith(
        padding: trim(media.padding),
        viewPadding: trim(media.viewPadding),
      ),
      child: child,
    );
  }
}
