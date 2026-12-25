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
///
/// The same widgets wrap the child with a column and without one, so a fold
/// that gains or loses the column rebuilds nothing below (the launch curtain
/// among it).
class ColumnSlack extends StatelessWidget {
  const ColumnSlack({super.key, required this.child});
  final Widget child;

  @override
  Widget build(BuildContext context) {
    final media = MediaQuery.of(context);
    final slack = WindowLayout.resolve(
      media.size,
      media.viewPadding,
    ).columnSide(kColumnSlack);
    return MediaQuery(
      data: media.copyWith(
        padding: media.padding - slack,
        viewPadding: media.viewPadding - slack,
      ),
      child: child,
    );
  }
}
