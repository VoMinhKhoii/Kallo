import 'package:flutter/widgets.dart';

import '../../../../../shared/widgets/motion/spring_value.dart';
import '../../../../../theme/kallo_motion.dart';

class Reveal extends StatelessWidget {
  const Reveal({super.key, required this.shown, required this.child});

  static const double _hiddenScale = 0.6;

  final bool shown;
  final Widget child;

  @override
  Widget build(BuildContext context) => IgnorePointer(
    ignoring: !shown,
    child: ExcludeSemantics(
      excluding: !shown,
      child: AnimatedOpacity(
        opacity: shown ? 1 : 0,
        alwaysIncludeSemantics: true,
        duration: KalloMotion.press,
        child: SpringValue(
          target: shown ? 1 : _hiddenScale,
          builder:
              (_, scale, child) => Transform.scale(scale: scale, child: child),
          child: child,
        ),
      ),
    ),
  );
}
