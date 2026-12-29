import 'dart:ui' show lerpDouble;

import 'package:flutter/widgets.dart';

import '../../../../../shared/widgets/motion/spring_value.dart';
import '../../../../../theme/kallo_colors.dart';
import '../../../../../theme/kallo_motion.dart';
import '../../../../../theme/kallo_theme.dart';
import '../../../logic/meal_log_mode.dart';
import 'mode_label.dart';
import 'reveal.dart';

class ModeSplitArrival extends StatelessWidget {
  const ModeSplitArrival({
    super.key,
    required this.split,
    this.fromLeft = 0,
    this.fromScale = 1,
    required this.child,
  });

  static const Duration _wait = Duration(milliseconds: 100);
  static const double _tappableFrom = 0.5;
  static final _arrives = KalloSpring.settlingIn(KalloMotion.emphasis);
  static final _leaves = KalloSpring.settlingIn(
    const Duration(milliseconds: 160),
  );

  final bool split;
  final double fromLeft;
  final double fromScale;
  final Widget child;

  @override
  Widget build(BuildContext context) => SpringValue(
    target: split ? 1 : 0,
    wait: split ? _wait : Duration.zero,
    spring: split ? _arrives : _leaves,
    builder: (_, value, child) {
      final shown = value.clamp(0.0, 1.0);
      return IgnorePointer(
        ignoring: !split || shown < _tappableFrom,
        child: ExcludeSemantics(
          excluding: !split,
          child: Opacity(
            opacity: shown,
            child: Transform.translate(
              offset: Offset(-fromLeft * (1 - shown), 0),
              child: Transform.scale(
                scale: lerpDouble(fromScale, 1, shown),
                child: child,
              ),
            ),
          ),
        ),
      );
    },
    child: child,
  );
}

class ComposerModeIcon extends StatelessWidget {
  const ComposerModeIcon({super.key, required this.mode, required this.split});

  static const double inCircle = (KalloIcons.hit - KalloIcons.action) / 2;
  static const double _toName =
      KalloIcons.hit + ComposerModeLabel.gap - inCircle;
  static const Duration _clearsCursor = Duration(milliseconds: 45);

  final MealLogMode mode;
  final bool split;

  @override
  Widget build(BuildContext context) => IgnorePointer(
    child: SpringValue(
      target: split ? _toName : 0,
      wait: split ? _clearsCursor : Duration.zero,
      builder:
          (_, slid, child) =>
              Transform.translate(offset: Offset(slid, 0), child: child),
      child: Stack(
        children: [
          for (final shown in [MealLogMode.normal, MealLogMode.cheat])
            Reveal(
              shown: mode == shown,
              child: Icon(
                mealModeIcon(shown),
                size: KalloIcons.action,
                color: KalloColors.text,
              ),
            ),
        ],
      ),
    ),
  );
}
