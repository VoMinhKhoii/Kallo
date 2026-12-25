import 'package:flutter/widgets.dart';

import '../../../../theme/calm_tokens.dart';
import '../../../../theme/kallo_theme.dart';
import '../onboarding_step_transition.dart';

/// A wizard step on a short, wide window (`WindowLayout.shortWide`: the
/// closed Duo on its side, a phone on its side), under the header that still
/// runs across the top: the bun, its bubble and the step's title in the left
/// half, the answers and the button in the right.
///
/// Stacked there, the header, the bun and the title took the top half of a
/// 466pt window and left the answers about 120pt: the chosen answer on the
/// cooking step sat half under Continue, and the About-you step showed none
/// of its activity levels. Side by side the answers get the window's height.
///
/// The halves split the width the page is given at its centre. The left
/// half's block is centred on the right half's height, button included, so
/// both halves stand on one centre line.
class OnboardingSplit extends StatelessWidget {
  const OnboardingSplit({
    super.key,
    required this.guide,
    required this.screen,
    required this.title,
    required this.direction,
    required this.answers,
    required this.ctaFoot,
  });

  /// The bun and its bubble.
  final Widget guide;

  /// The step's 1-based number: it keys the title, which travels with the
  /// answers from step to step.
  final int screen;
  final String title;

  /// [OnboardingStepTransition.direction].
  final int direction;

  /// The answers with the button pinned under them, the full height of the
  /// half (`OnboardingAnswer`).
  final Widget answers;

  /// From the button's bottom edge to the window's: the left half centres
  /// its block above it.
  final double ctaFoot;

  /// Between the two halves, half of it on each side of the centre.
  static const double seam = KalloSpacing.sp6;

  @override
  Widget build(BuildContext context) => Row(
    crossAxisAlignment: CrossAxisAlignment.stretch,
    children: [
      Expanded(
        child: Padding(
          padding: EdgeInsets.only(
            left: KalloSpacing.sp6,
            right: seam / 2,
            bottom: ctaFoot,
          ),
          // Scrolls when the keyboard leaves the half shorter than the
          // block. A scroll view only clips once its content overflows or
          // moves, so at rest the bubble's tail and shadow, which stand
          // outside its box, are drawn whole.
          child: Center(
            child: SingleChildScrollView(
              child: Column(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  guide,
                  const SizedBox(height: KalloSpacing.sp3),
                  OnboardingStepTransition(
                    direction: direction,
                    expand: false,
                    child: KeyedSubtree(
                      key: ValueKey(screen),
                      child: Text(title, style: kPageTitle()),
                    ),
                  ),
                ],
              ),
            ),
          ),
        ),
      ),
      Expanded(
        child: Padding(
          padding: const EdgeInsets.only(
            left: seam / 2,
            right: KalloSpacing.sp6,
          ),
          child: answers,
        ),
      ),
    ],
  );
}
