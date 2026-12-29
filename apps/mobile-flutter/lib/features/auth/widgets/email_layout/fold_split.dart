import 'dart:math' as math;

import 'package:flutter/widgets.dart';

import '../../../../theme/kallo_theme.dart';

/// Two blocks either side of a fold that runs ACROSS the window (Duo's inner
/// display held tall): [above] ends half of [seam] over the fold line and
/// [below] starts half of it under.
///
/// [seam] is the gap the two blocks keep on a phone, so the form has the
/// shape it has everywhere else and only its place on the page changes. A
/// wider gap that emptied the whole 40pt fold band pulled the
/// field and its button apart, and the owner turned it down. Flat, the
/// crease then falls in the form's own seam; half folded, the field is on
/// the upright screen and the button on the base.
///
/// The email form centred as one block put whatever happened to land at
/// mid-height on the crease: in Vietnamese, "Gửi mã" started 0.8pt under
/// it. Anchored to the fold, the field is wholly above it and its button
/// wholly below, whatever the language or the text size.
///
/// [foldTop] is the fold line's distance from this widget's top. Where
/// [above] is taller than the room over the fold (very large text), it
/// pushes the rest down and the page scrolls.
class FoldSplit extends StatelessWidget {
  const FoldSplit({
    super.key,
    required this.foldTop,
    required this.above,
    required this.below,
    this.seam = KalloSpacing.sp3 + KalloSpacing.sp2,
  });

  final double foldTop;

  /// The gap between [above] and [below], centred on the fold. The default
  /// is the email form's: 12 under the field, 8 over the button.
  final double seam;
  final Widget above;
  final Widget below;

  @override
  Widget build(BuildContext context) => Column(
    mainAxisSize: MainAxisSize.min,
    crossAxisAlignment: CrossAxisAlignment.stretch,
    children: [
      ConstrainedBox(
        constraints: BoxConstraints(minHeight: math.max(0, foldTop - seam / 2)),
        child: Align(
          alignment: Alignment.bottomCenter,
          heightFactor: 1,
          child: above,
        ),
      ),
      SizedBox(height: seam),
      below,
    ],
  );
}
