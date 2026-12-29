import 'package:flutter/widgets.dart';

import 'morph_menu_motion.dart';
import 'morph_menu_placement.dart';

class MorphMenuStage extends FlowDelegate {
  MorphMenuStage({required this.motion, required this.placement})
    : super(repaint: motion.changes);

  final MorphMenuMotion motion;
  final MorphMenuPlacement placement;

  @override
  BoxConstraints getConstraintsForChild(int i, BoxConstraints constraints) =>
      placement.lifts && i == 0
          ? BoxConstraints.tight(placement.anchor.size)
          : placement.limits;

  @override
  void paintChildren(FlowPaintingContext context) {
    final last = context.childCount - 1;
    final spot = placement.resolve(context.getChildSize(last)!);
    if (placement.lifts) {
      final at = Rect.lerp(placement.anchor, spot.item, motion.lift)!;
      context.paintChild(
        0,
        transform: _scaled(at.width / placement.anchor.width, at.topLeft),
      );
    }
    context.paintChild(
      last,
      transform: _scaled(
        motion.scale,
        spot.mouth + (spot.menu - spot.mouth) * motion.scale,
      ),
    );
  }

  static Matrix4 _scaled(double scale, Offset topLeft) =>
      Matrix4.translationValues(topLeft.dx, topLeft.dy, 0)
        ..scaleByDouble(scale, scale, 1, 1);

  @override
  bool shouldRelayout(MorphMenuStage oldDelegate) =>
      placement != oldDelegate.placement;

  @override
  bool shouldRepaint(MorphMenuStage oldDelegate) =>
      placement != oldDelegate.placement;
}
