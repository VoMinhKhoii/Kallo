import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/widgets.dart';
import '../../../../shared/widgets/surface/kallo_primitives.dart';
import '../../logic/onboarding_step_spec.dart';
import '../backdrop/backdrop_slice.dart';
import '../onboarding_step_content.dart';
import '../onboarding_step_transition.dart';

/// The CTA overlays the content rather than sitting beside it in the Column,
/// so a long list (screen 2's A–Z countries) genuinely runs under the button and
/// fades out behind it. A Column would stop the list dead above the button,
/// and a list ending on a hard edge reads as "that is all there is".
///
/// The band under the CTA is a BackdropSlice rather than a flat canvas fill:
/// it hides scrolling content without cutting a rectangle out of StepBackdrop's
/// blobs. Its top edge ramps in over 40pt, dissolving the last of the list.
/// With nothing more to show it is the same pixels over themselves, so it
/// costs nothing to leave on.
class OnboardingAnswer extends StatelessWidget {
  const OnboardingAnswer({
    super.key,
    required this.field,
    required this.backdropLink,
    required this.inset,
    required this.screen,
    required this.spec,
    required this.direction,
    required this.busy,
    this.onContinue,
    this.onBack,
    this.split = false,
  });

  /// Room between the end of the scrolling answers and the button, so a row
  /// cut there reads as more below rather than as sliced by the button.
  static const double ctaGap = 12;

  /// Over the answers, under the [ctaGap]: they dissolve rather than end.
  static const double fadeHeight = 40;

  /// The answers' half of a step split in two (`OnboardingSplit`): the title
  /// stands in the other half.
  final bool split;

  /// The whole screen's box, matching StepBackdrop behind it so the CTA
  /// band aligns its copy of the blobs. The band reaches the physical bottom
  /// and carries the home indicator's inset below its button.
  final Size field;

  /// [BackdropSlice.link].
  final LayerLink backdropLink;
  final double inset;
  final int screen;
  final OnboardingStepSpec spec;
  final int direction;
  final bool busy;
  final VoidCallback? onContinue;
  final VoidCallback? onBack;

  @override
  Widget build(BuildContext context) => Stack(
    children: [
      Positioned.fill(
        child: OnboardingStepTransition(
          direction: direction,
          child: KeyedSubtree(
            key: ValueKey(screen),
            // Inside the keyed subtree: the swipe commits by threshold, so
            // there is no in-flight state to carry across a screen change, and
            // mounting per screen means the callback is always the current
            // screen's.
            child: OnboardingStepContent(
              spec: spec,
              bottomInset: 62 + ctaGap + inset,
              onBack: onBack,
              titled: !split,
            ),
          ),
        ),
      ),
      Positioned(
        left: 0,
        right: 0,
        bottom: 0,
        child: BackdropSlice(
          field: field,
          link: backdropLink,
          fadeHeight: fadeHeight,
          child: Padding(
            padding: EdgeInsets.only(
              top: fadeHeight + ctaGap,
              bottom: 12 + inset,
            ),
            child: _cta(),
          ),
        ),
      ),
    ],
  );

  Widget _cta() {
    final button = KalloButton(
      title: spec.ctaLabel,
      animateTitle: true,
      variant: KalloButtonVariant.cta,
      loading: busy,
      disabled: onContinue == null,
      onPressed: onContinue,
    );
    if (!busy) return button;
    return Semantics(
      container: true,
      button: true,
      enabled: false,
      label: spec.ctaLabel,
      value: tr('common.loading'),
      excludeSemantics: true,
      child: button,
    );
  }
}
