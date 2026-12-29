import 'dart:math' as math;

import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../shell/window/window_layout.dart';
import '../../../shared/widgets/panes/narrative_panes.dart';

import '../../../shared/widgets/brand/wordmark_bar.dart';
import '../../../shared/widgets/typography/balanced_text.dart';
import '../../../shared/widgets/toast/top_toast.dart';
import '../../../shell/nav/nav_actions.dart';
import '../../../theme/calm_tokens.dart';
import '../../../theme/kallo_colors.dart';
import '../../../theme/kallo_theme.dart';
import '../../onboarding/widgets/backdrop/step_backdrop.dart';
import '../../onboarding/widgets/start/start_hero.dart';
import '../providers/auth_form_controller.dart';
import '../widgets/auth_controls.dart';
import '../widgets/auth_fill.dart';
import '../widgets/email_auth_form.dart';
import '../widgets/email_code_view.dart';
import '../widgets/email_layout/fold_split.dart';
import '../widgets/email_layout/or_rule.dart';
import '../widgets/welcome/apple_button.dart';
import '../widgets/welcome/auth_legal_links.dart';
import '../widgets/welcome/google_button.dart';

/// The email path as its own route — `/sign-in/email`, or `/save-plan/email`
/// when it was reached from the post-onboarding "Save your plan" step.
///
/// It used to be a face swapped inside [AuthPage], which meant the system back
/// gesture left the whole auth surface instead of returning to the options, and
/// the two entry points could not open in different modes. As a route it gets a
/// real back stack: the chevron in the wordmark row pops to whichever screen
/// pushed it.
///
/// It wears the wizard's [StepBackdrop] — the dialled-down top sweep and the
/// four blobs — because both of its entry points do: `/save-plan/email` is
/// pushed straight off `/save-plan`, and a flat surface here would read as
/// leaving onboarding rather than as one more step of it.
///
/// Apple and Google sit UNDER the form, past an "or" rule, driven by the same
/// [signInControllerProvider] as the welcome face — so choosing "Continue with
/// email" and then changing your mind costs no navigation. Once a code is
/// sent, the code-entry state replaces the form in place.
class EmailAuthScreen extends ConsumerStatefulWidget {
  const EmailAuthScreen({super.key, required this.createAccount});

  /// Which title the screen wears. Comes from the route: `/save-plan/email` is
  /// reached by someone who just built a plan and has no account yet, so it
  /// reads "Create your account"; `/sign-in/email` reads "Welcome back". The
  /// form is the same either way — the code creates the account if needed.
  final bool createAccount;

  @override
  ConsumerState<EmailAuthScreen> createState() => _EmailAuthScreenState();
}

class _EmailAuthScreenState extends ConsumerState<EmailAuthScreen> {
  final _taskKey = GlobalKey();
  static final _provider = signInControllerProvider;

  AuthFormController get _controller => ref.read(_provider.notifier);

  void _toast(String message) {
    showTopToast(context, message, variant: TopToastVariant.error);
  }

  void _back() => popOr(context, (router) => router.go('/sign-in'));

  @override
  Widget build(BuildContext context) {
    final state = ref.watch(_provider);
    final showCode = state.pendingEmail != null;
    ref.listen<AuthFormState>(_provider, (prev, next) {
      final error = next.error;
      if (next.pendingEmail != null && error != null && error != prev?.error) {
        _toast(error);
      }
    });
    final layout = WindowLayout.of(context);
    final topMin = MediaQuery.viewPaddingOf(context).top == 0 ? 12.0 : 0.0;
    // Held tall, the fold's distance from the top of the form: the window's
    // middle, less the safe area, the wordmark row and the form's own inset.
    // The form keeps its phone shape and is placed so that the seam between
    // the field and the button is what lands on the fold.
    final foldTop =
        layout.foldAcross
            ? layout.size.height / 2 -
                math.max(MediaQuery.paddingOf(context).top, topMin) -
                WordmarkBar.rowHeight -
                KalloSpacing.sp5
            : null;

    final task = CustomScrollView(
      key: _taskKey,
      slivers: [
        AuthFill(
          padding: const EdgeInsets.fromLTRB(
            kAuthInset,
            KalloSpacing.sp5,
            kAuthInset,
            KalloSpacing.sp5,
          ),
          // Centred in the space under the wordmark, except across a fold,
          // where the form is measured from its top down to the fold.
          child: Align(
            alignment: foldTop == null ? Alignment.center : Alignment.topCenter,
            child:
                showCode
                    ? EmailCodeView(
                      provider: _provider,
                      onNotice:
                          (message) => showTopToast(
                            context,
                            message,
                            variant: TopToastVariant.success,
                          ),
                      arrange:
                          foldTop == null
                              ? null
                              : (heading, field, actions) => FoldSplit(
                                foldTop: foldTop,
                                above: _column([
                                  heading,
                                  const SizedBox(height: KalloSpacing.sp5),
                                  field,
                                ]),
                                below: actions,
                              ),
                    )
                    : _form(state, foldTop: foldTop),
          ),
        ),
      ],
    );
    return Scaffold(
      backgroundColor: KalloColors.surface,
      body: Stack(
        children: [
          // Outside the SafeArea on purpose: the sweep starts at the very top
          // of the screen, behind the status bar, exactly as it does on the
          // `/save-plan` screen this route is pushed from.
          const Positioned.fill(child: StepBackdrop()),
          _panes(
            SafeArea(
              minimum: EdgeInsets.only(top: topMin),
              child: Column(
                children: [
                  Padding(
                    padding: const EdgeInsets.symmetric(
                      horizontal: WordmarkBar.rowInset,
                    ),
                    child: WordmarkBar(
                      leading: AuthBackButton(
                        onBack: state.busy ? null : _back,
                      ),
                    ),
                  ),
                  // Centred in the space under the wordmark, as the welcome face
                  // is, rather than hung off the top with the bottom half empty.
                  // A phone too short for it (or the keyboard) scrolls instead.
                  Expanded(child: task),
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }

  /// Beside the fold the whole column is the near pane and the start preview
  /// keeps the far one.
  Widget _panes(Widget column) =>
      NarrativePanes(far: const StartHero(), near: column, single: column);

  Widget _form(AuthFormState state, {required double? foldTop}) {
    // A window this short (a phone or the closed Duo on its side) cannot show
    // the form down to Google. The subtitle is the one line it can lose, and
    // the seams around the form close up the last few points.
    final layout = WindowLayout.of(context);
    final short = layout.compactHeight;
    // Beside a control column the whole page already stands to one side of
    // the display, and a heading set to that side again read as off. It is
    // centred over the form there (owner, 2026-11-30).
    final align = layout.hasControlColumn ? TextAlign.center : null;
    final seam = SizedBox(height: short ? KalloSpacing.sp3 : KalloSpacing.sp5);
    final heading = <Widget>[
      // The page title, in the sans page-title token. It was Lora 26 — the
      // serif is the wordmark's voice now, and the wordmark is right above it.
      Text(
        widget.createAccount
            ? tr('auth.dialog.signUpTitle')
            : tr('auth.dialog.signInTitle'),
        textAlign: align,
        style: kPageTitle(),
      ),
      if (!short) ...[
        const SizedBox(height: KalloSpacing.sp2),
        Text(
          widget.createAccount
              ? tr('auth.dialog.signUpSubtitle')
              : tr('auth.dialog.signInSubtitle'),
          textAlign: align,
          style: dashBody(color: kInkMuted),
        ),
      ],
      seam,
    ];
    // Across a fold, the heading and the field stand over it and the button
    // under it, at the gap they keep on a phone.
    final form = EmailAuthForm(
      provider: _provider,
      arrange:
          foldTop == null
              ? null
              : (field, submit) => FoldSplit(
                foldTop: foldTop,
                above: _column([...heading, field]),
                below: submit,
              ),
    );
    // The same two social options the welcome face offers, on the same
    // controller — so nobody has to go back to reach them — and the terms
    // that continuing with any of them agrees to.
    final others = <Widget>[
      if (appleSignInAvailable()) ...[
        AppleButton(busy: state.busy, onPressed: _controller.signInWithApple),
        const SizedBox(height: KalloSpacing.sp3),
      ],
      GoogleButton(
        busy: state.busy,
        loading: state.googleBusy,
        onPressed: _controller.signInWithGoogle,
      ),
      const SizedBox(height: KalloSpacing.sp6),
      BalancedText(
        tr('auth.welcome.terms'),
        style: dashMeta().copyWith(fontSize: kAuthFootnote),
      ),
      const AuthLegalLinks(),
    ];
    return _column([
      if (foldTop == null) ...heading,
      form,
      seam,
      const OrRule(),
      seam,
      ...others,
    ]);
  }

  static Widget _column(List<Widget> children) => Column(
    crossAxisAlignment: CrossAxisAlignment.stretch,
    mainAxisSize: MainAxisSize.min,
    children: children,
  );
}
