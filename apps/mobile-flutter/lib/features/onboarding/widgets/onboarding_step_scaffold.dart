import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/material.dart';
import 'narrative/onboarding_answer.dart';

import '../../../shared/widgets/panes/narrative_panes.dart';
import '../../../shell/window/window_layout.dart';
import '../../../theme/kallo_theme.dart';
import '../data/constants.dart';
import '../logic/onboarding_step_spec.dart';
import 'backdrop/step_backdrop.dart';
import 'narrative/onboarding_guide.dart';
import 'narrative/onboarding_split.dart';
import 'onboarding_step_header.dart';
import 'start/start_hero.dart';

/// The onboarding's persistent chrome, and the content that slides inside it.
///
/// Across the six steps the backdrop, header, mascot and CTA stay mounted in
/// their current layout. Only the title and body travel, through
/// OnboardingStepTransition and OnboardingStepContent; the latter also catches
/// a right-swipe back. Beside the fold the whole column is the near pane and
/// the start preview stands in the far one, as it does from `/start` to
/// `/save-plan`; a fold moves the keyed column across without replacing its
/// field controllers or country-list scroll position.
///
/// Two fixtures morph rather than hold still. The bubble retypes its new line
/// when speech changes and animates its height instead of shoving the title
/// in one frame. The CTA cross-fades its label from Continue to Save my plan
/// and fades between enabled and disabled.
class OnboardingStepScaffold extends StatefulWidget {
  const OnboardingStepScaffold({
    super.key,
    required this.screen,
    required this.spec,
    required this.direction,
    this.busy = false,
    this.onContinue,
    this.onBack,
    this.onSkip,
    this.locked = false,
    this.skipBusy = false,
  });

  /// 1-based wizard screen, out of [kOnboardingScreenCount]. It keys the
  /// content region, so each screen gets a fresh scroll offset and fresh field
  /// controllers instead of inheriting the last one's.
  final int screen;

  final OnboardingStepSpec spec;

  /// +1 walking forward, -1 walking Back — the sweep mirrors with it.
  final int direction;

  /// Null disables the CTA (screen 3 with an out-of-range metric).
  final VoidCallback? onContinue;
  final bool busy;

  /// Screen 1 pops the wizard instead; every other screen goes back one.
  final VoidCallback? onBack;

  /// Absent on screen 1 — a language has to be chosen.
  final VoidCallback? onSkip;
  final bool locked;
  final bool skipBusy;

  @override
  State<OnboardingStepScaffold> createState() => _OnboardingStepScaffoldState();
}

class _OnboardingStepScaffoldState extends State<OnboardingStepScaffold> {
  final _bodyKey = GlobalKey();
  final _columnKey = GlobalKey();
  final _backdropLink = LayerLink();
  int get screen => widget.screen;
  OnboardingStepSpec get spec => widget.spec;
  int get direction => widget.direction;
  bool get busy => widget.busy;
  VoidCallback? get onContinue => widget.onContinue;
  VoidCallback? get onBack => widget.onBack;
  VoidCallback? get onSkip => widget.onSkip;

  @override
  Widget build(BuildContext context) {
    // The band runs to the PHYSICAL bottom edge, so the button on it carries
    // the home indicator's inset itself.
    final inset = MediaQuery.viewPaddingOf(context).bottom;
    return LayoutBuilder(
      builder:
          (context, box) => Stack(
            children: [
              Positioned.fill(
                child: CompositedTransformTarget(
                  link: _backdropLink,
                  child: const StepBackdrop(),
                ),
              ),
              _panes(
                // Only the chrome is inset, and only at the top: the band below it
                // reaches the screen's bottom edge on purpose.
                SafeArea(
                  key: _columnKey,
                  bottom: false,
                  minimum: EdgeInsets.only(
                    top: MediaQuery.viewPaddingOf(context).top == 0 ? 12 : 0,
                  ),
                  child: _page(box.biggest, inset),
                ),
              ),
            ],
          ),
    );
  }

  /// One column, or on a short, wide window the step in two halves under
  /// the same header.
  Widget _page(Size field, double inset) {
    // The window's shape, and room for two columns in the box the step is
    // given: the resume dialog's card stands in a short, wide window too
    // (under a pinned video) and is one pane wide.
    final split =
        WindowLayout.of(context).shortWide && field.width >= kShortWideMinWidth;
    final page = Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        // Edge to edge: the header insets its own row so the chevron glyph
        // lands on the gutter the title below it starts on.
        OnboardingStepHeader(
          step: screen,
          total: kOnboardingScreenCount,
          progressLabel: tr(
            'onboarding.stepOf',
            namedArgs: {
              'current': '$screen',
              'total': '$kOnboardingScreenCount',
            },
          ),
          onBack: onBack,
          onSkip: onSkip,
          locked: widget.locked,
          skipLabel: onSkip == null ? null : tr('common.skip'),
          skipBusy: widget.skipBusy,
          busyLabel: tr('common.loading'),
        ),
        const SizedBox(height: KalloSpacing.sp3),
        Expanded(
          child:
              split
                  ? OnboardingSplit(
                    guide: OnboardingGuide(screen: screen),
                    screen: screen,
                    title: spec.title,
                    direction: direction,
                    answers: _body(field, inset, split: true),
                    ctaFoot: 12 + inset,
                  )
                  : Padding(
                    padding: const EdgeInsets.symmetric(
                      horizontal: KalloSpacing.sp6,
                    ),
                    child: _guideAndContent(field, inset),
                  ),
        ),
      ],
    );
    if (split) return page;
    return Center(
      child: ConstrainedBox(
        constraints: const BoxConstraints(maxWidth: 468),
        child: page,
      ),
    );
  }

  Widget _panes(Widget column) =>
      NarrativePanes(far: const StartHero(), near: column, single: column);

  Widget _guideAndContent(Size field, double inset) => Column(
    crossAxisAlignment: CrossAxisAlignment.stretch,
    children: [
      OnboardingGuide(screen: screen),
      const SizedBox(height: KalloSpacing.sp3),
      Expanded(child: _body(field, inset)),
    ],
  );

  Widget _body(Size field, double inset, {bool split = false}) =>
      OnboardingAnswer(
        split: split,
        key: _bodyKey,
        field: field,
        backdropLink: _backdropLink,
        inset: inset,
        screen: screen,
        spec: spec,
        direction: direction,
        busy: busy,
        onContinue: onContinue,
        onBack: widget.locked ? null : onBack,
      );
}
