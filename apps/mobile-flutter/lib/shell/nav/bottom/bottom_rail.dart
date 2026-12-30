import 'dart:math' as math;

import 'package:flutter/widgets.dart';

import '../../../theme/calm_tokens.dart';
import '../../../theme/kallo_colors.dart';
import '../../../theme/kallo_motion.dart';
import '../../../theme/kallo_palette.dart';

abstract final class RailGeometry {
  static const inset = 4.0;
  static const well = kNavAddSize + inset;
  static const cap = kNavHeight / 2 - inset;
  static const notch = kNavAddSize / 2 + inset;
  static final lift = math.sqrt(
    math.pow(cap + notch + inset, 2) - math.pow(cap + well / 2, 2),
  );
  static final extent = kNavHeight / 2 + lift + notch;

  static Path outline(double width) {
    const shoulder = 22.0;
    const end = kNavHeight / 2;
    final top = extent - kNavHeight;
    final cx = width / 2;
    final dy = top + shoulder - notch;
    final span = math.sqrt(math.pow(shoulder + notch, 2) - dy * dy);
    final x = span * notch / (shoulder + notch);
    final y = notch + dy * notch / (shoulder + notch);
    return Path()
      ..moveTo(end, top)
      ..lineTo(cx - span, top)
      ..arcToPoint(Offset(cx - x, y), radius: const Radius.circular(shoulder))
      ..arcToPoint(
        Offset(cx + x, y),
        radius: const Radius.circular(notch),
        clockwise: false,
      )
      ..arcToPoint(
        Offset(cx + span, top),
        radius: const Radius.circular(shoulder),
      )
      ..lineTo(width - end, top)
      ..arcToPoint(
        Offset(width - end, extent),
        radius: const Radius.circular(end),
      )
      ..lineTo(end, extent)
      ..arcToPoint(Offset(end, top), radius: const Radius.circular(end))
      ..close();
  }
}

class BottomRail extends StatelessWidget {
  const BottomRail({super.key, required this.children, required this.selected})
    : assert(children.length == 5);

  final List<Widget> children;
  final int selected;

  @override
  Widget build(BuildContext context) => LayoutBuilder(
    builder: (context, constraints) {
      const inset = RailGeometry.inset;
      const well = RailGeometry.well;
      final center = constraints.maxWidth / 2;
      final step = (center + well / 2 - inset) / 3;
      final width = 2 * step - well;
      final dark = KalloPalette.current.isDark;
      double x(int slot) => center + (slot - 2) * step;
      double hitWidth(int slot) {
        if (slot == selected) return math.max(step, width);
        if ((slot - selected).abs() == 1) return math.min(step, well);
        return step;
      }

      return CustomPaint(
        painter: _RailPainter(KalloColors.sheet, dark, constraints.maxWidth),
        child: Stack(
          children: [
            if (selected >= 0)
              AnimatedPositioned(
                key: ValueKey((constraints.maxWidth, selected < 2)),
                duration:
                    MediaQuery.disableAnimationsOf(context)
                        ? Duration.zero
                        : KalloMotion.quick,
                curve: Curves.easeOut,
                left: x(selected) - width / 2,
                bottom: inset,
                height: kNavHeight - 2 * inset,
                width: width,
                child: IgnorePointer(
                  child: DecoratedBox(
                    key: const ValueKey('tab-highlight'),
                    decoration: BoxDecoration(
                      color: dark ? KalloColors.chartMuted : KalloColors.hover,
                      borderRadius: BorderRadius.circular(RailGeometry.cap),
                    ),
                  ),
                ),
              ),
            for (final (slot, child) in children.indexed)
              if (slot == 2)
                Positioned(
                  top: inset,
                  left: center - kNavAddSize / 2,
                  child: child,
                )
              else
                Positioned(
                  bottom: 0,
                  height: kNavHeight,
                  left: x(slot) - hitWidth(slot) / 2,
                  width: hitWidth(slot),
                  child: child,
                ),
          ],
        ),
      );
    },
  );
}

class _RailPainter extends CustomPainter {
  _RailPainter(this.color, this.dark, this.width);

  final Color color;
  final bool dark;
  final double width;
  late final Path shape = RailGeometry.outline(width);

  @override
  bool hitTest(Offset position) =>
      shape.contains(position) ||
      (position - Offset(width / 2, RailGeometry.notch)).distance <=
          RailGeometry.notch;

  @override
  void paint(Canvas canvas, Size size) {
    if (!dark) {
      for (final shadow in kNavShadows) {
        canvas.drawPath(shape.shift(shadow.offset), shadow.toPaint());
      }
    }
    canvas.drawPath(shape, Paint()..color = color);
  }

  @override
  bool shouldRepaint(_RailPainter oldDelegate) =>
      color != oldDelegate.color ||
      dark != oldDelegate.dark ||
      width != oldDelegate.width;
}
