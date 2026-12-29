import 'dart:math' as math;

import 'package:flutter/widgets.dart';

import 'start_hero.dart';

/// Stands [child] beside the start picture ([StartHero]) with both on one
/// centre line: the child's middle, as painted, sits on the picture's.
///
/// Centring each half in its own box put the text 19pt over the picture on
/// the open display: the dishes reach further under the card than over it,
/// and the column's last line is a quiet link whose 44pt target runs on
/// under its label. [footSlack] is that run-on; the line itself comes from
/// the picture's own geometry, so it follows the picture's scale.
///
/// The child keeps to the safe area (12pt under the top where there is no
/// inset) and takes its own height, scrolling inside it when that is more.
class PictureLevel extends StatelessWidget {
  const PictureLevel({
    super.key,
    required this.pictureWidth,
    required this.child,
    this.footSlack = 0,
  });

  /// The width of the picture's pane.
  final double pictureWidth;

  /// How far the child's box runs on under its last painted line.
  final double footSlack;

  final Widget child;

  /// What a column ending on a 44pt quiet target (`MetaAction`, the legal
  /// links) carries under its 13–14pt label: 14pt under a descender, 16 in
  /// Vietnamese without one. 15 holds both languages within a point.
  static const double quietFoot = 15;

  @override
  Widget build(BuildContext context) {
    final padding = MediaQuery.paddingOf(context);
    return CustomSingleChildLayout(
      delegate: _Level(
        line: StartHero.middle(context, pictureWidth) + footSlack / 2,
        top: math.max(padding.top, 12),
        bottom: padding.bottom,
      ),
      child: child,
    );
  }
}

class _Level extends SingleChildLayoutDelegate {
  const _Level({required this.line, required this.top, required this.bottom});

  final double line;
  final double top;
  final double bottom;

  @override
  BoxConstraints getConstraintsForChild(BoxConstraints constraints) =>
      BoxConstraints(
        maxWidth: constraints.maxWidth,
        maxHeight: math.max(0, constraints.maxHeight - top - bottom),
      );

  @override
  Offset getPositionForChild(Size size, Size childSize) => Offset(
    (size.width - childSize.width) / 2,
    (line - childSize.height / 2).clamp(
      top,
      math.max(top, size.height - bottom - childSize.height),
    ),
  );

  @override
  bool shouldRelayout(_Level old) =>
      old.line != line || old.top != top || old.bottom != bottom;
}
