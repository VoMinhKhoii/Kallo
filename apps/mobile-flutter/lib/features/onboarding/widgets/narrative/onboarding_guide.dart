import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/widgets.dart';

import '../../../../shared/widgets/mascot/bun_mascot.dart';
import '../../../../theme/kallo_motion.dart';

/// The bun and its bubble over a wizard step, speaking the step's line.
///
/// A longer line grows the bubble; unanimated, that shove lands on the title
/// in one frame. NOT clipped — the bubble's tail and its shadow both live
/// outside its box, and clipping them would change how the band reads at
/// rest, not just mid-morph.
class OnboardingGuide extends StatelessWidget {
  const OnboardingGuide({super.key, required this.screen});

  /// 1-based wizard screen: which line the bun speaks.
  final int screen;

  @override
  Widget build(BuildContext context) => AnimatedSize(
    duration: KalloMotion.quick,
    curve: KalloEase.standard,
    alignment: Alignment.topCenter,
    clipBehavior: Clip.none,
    child: BunMascot(speech: tr('onboarding.guide.step$screen')),
  );
}
