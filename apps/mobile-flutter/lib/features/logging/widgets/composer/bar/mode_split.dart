import 'package:flutter/widgets.dart';

import '../../../../../shared/widgets/motion/spring_value.dart';
import '../../../../../theme/kallo_colors.dart';
import '../../../../../theme/kallo_motion.dart';
import '../../../../../theme/kallo_theme.dart';
import '../../../logic/meal_log_mode.dart';
import 'reveal.dart';

class ModeSplitArrival extends StatelessWidget {
  const ModeSplitArrival({
    super.key,
    required this.split,
    required this.builder,
    required this.child,
  });

  static const Duration _wait = Duration(milliseconds: 100);
  static const Duration _leaves = Duration(milliseconds: 160);

  final bool split;
  final ValueWidgetBuilder<double> builder;
  final Widget child;

  @override
  Widget build(BuildContext context) => SpringValue(
    target: split ? 1 : 0,
    wait: split ? _wait : Duration.zero,
    over: split ? KalloMotion.emphasis : _leaves,
    builder:
        (context, value, child) =>
            builder(context, value.clamp(0.0, 1.0), child),
    child: child,
  );
}

class ComposerModeIcon extends StatelessWidget {
  const ComposerModeIcon({super.key, required this.mode, required this.split});

  static const Duration _clearsCursor = Duration(milliseconds: 45);
  static const double _inCircle = (KalloIcons.hit - KalloIcons.action) / 2;
  static const double _besideName = KalloIcons.hit + KalloSpacing.sp1_5;

  final MealLogMode mode;
  final bool split;

  @override
  Widget build(BuildContext context) => Positioned(
    left: _inCircle,
    top: _inCircle,
    child: IgnorePointer(
      child: SpringValue(
        target: split ? _besideName - _inCircle : 0,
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
    ),
  );
}
