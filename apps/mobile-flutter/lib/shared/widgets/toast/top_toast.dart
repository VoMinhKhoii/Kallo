import 'dart:async';

import 'package:flutter/material.dart';
import '../../../shell/window/window_layout.dart';
import '../../../shell/window/window_regions.dart';

import '../../../theme/kallo_motion.dart';
import 'action_toast_slot.dart';
import 'passive_toast_slot.dart';
import 'passive_toasts.dart';
import 'toast_dismiss_gestures.dart';
import 'top_toast_pill.dart';

// The tone enum lives with the pill that renders it; re-exported so callers
// keep importing one file for `showTopToast` + `TopToastVariant`.
export 'top_toast_pill.dart' show TopToastVariant;

/// Show a brief toast pinned to the TOP of the screen (matches the web's
/// top-anchored toasts) — a white pill that slides+fades in, holds, then leaves.
/// Used for save confirmations, quiet acknowledgements, and error notices
/// (`variant: TopToastVariant.error`).
///
/// When [actionLabel] is given the pill becomes interactive (e.g. an "Undo"
/// affordance) and holds for [duration]. The returned future completes when the
/// toast is gone — by tap, timeout, or the action — mirroring the Material
/// `SnackBar.closed` future so callers can finalize work on dismissal.
Future<void> showTopToast(
  BuildContext context,
  String message, {
  TopToastVariant variant = TopToastVariant.success,
  String? actionLabel,
  VoidCallback? onAction,
  Duration duration = const Duration(milliseconds: 2200),
}) {
  final overlay = Overlay.maybeOf(context, rootOverlay: true);
  if (overlay == null) return Future<void>.value();
  final key = actionLabel == null ? '${variant.name}:$message' : null;
  final showing = key == null ? null : passiveToastShowing(key);
  if (showing != null) return showing;
  final completer = Completer<void>();
  late final OverlayEntry entry;
  entry = OverlayEntry(
    builder:
        (_) => _TopToast(
          message: message,
          variant: variant,
          actionLabel: actionLabel,
          onAction: onAction,
          duration: duration,
          onDone: () {
            if (entry.mounted) entry.remove();
            if (!completer.isCompleted) completer.complete();
          },
        ),
  );
  if (key != null) holdPassiveToast(key, entry, completer.future);
  overlay.insert(entry);
  return completer.future;
}

/// The toast's lifecycle: slide+fade in, hold for [duration], leave. The pill
/// it wraps is presentational only ([TopToastPill]).
class _TopToast extends StatefulWidget {
  const _TopToast({
    required this.message,
    required this.variant,
    required this.actionLabel,
    required this.onAction,
    required this.duration,
    required this.onDone,
  });

  final String message;
  final TopToastVariant variant;
  final String? actionLabel;
  final VoidCallback? onAction;
  final Duration duration;
  final VoidCallback onDone;

  @override
  State<_TopToast> createState() => _TopToastState();
}

class _TopToastState extends State<_TopToast> with TickerProviderStateMixin {
  late final AnimationController _c = AnimationController(
    vsync: this,
    duration: KalloMotion.banner,
  );

  /// [KalloEase.exit] as the `reverseCurve` is not decoration. Without it the
  /// close runs [KalloEase.enter] backwards, which holds the pill near its
  /// resting position for the first half of the dismissal — the exact lag
  /// `KalloEase.exit` was written to remove, in the one widget that had been
  /// ignoring it.
  late final Animation<Offset> _slide = Tween<Offset>(
    begin: const Offset(0, -0.4),
    end: Offset.zero,
  ).animate(
    CurvedAnimation(
      parent: _c,
      curve: KalloEase.enter,
      reverseCurve: KalloEase.exit,
    ),
  );

  Timer? _hold;
  bool _leaving = false;

  @override
  void initState() {
    super.initState();
    _c.forward();
    _hold = Timer(widget.duration, _dismiss);
  }

  Future<void> _dismiss({bool act = false}) async {
    if (!mounted || _leaving) return;
    _leaving = true;
    _hold?.cancel();
    if (act) widget.onAction?.call();
    await _c.reverse();
    widget.onDone();
  }

  /// Stop the dwell while a finger is on the pill, so a toast cannot expire
  /// out from under someone reaching for its action.
  void _holdFor() => _hold?.cancel();

  /// Release RE-ARMS the full dwell rather than resuming the remainder.
  ///
  /// The remainder is the nicer behaviour and it was built twice; both
  /// mechanisms cost more than the nicety is worth. A `Stopwatch` beside the
  /// `Timer` reads the WALL clock while the timer runs on fake-async under
  /// test, so the remainder computes as the whole duration and the
  /// distinction is untestable. Driving the dwell from an
  /// `AnimationController` shares the scheduler's clock and fixes that — at
  /// the cost of a frame every vsync for the whole dwell, to animate nothing
  /// visible, and of `pumpAndSettle` never settling while it runs. A re-arm
  /// costs nothing and is wrong only for someone who keeps brushing the pill.
  void _resume() {
    if (mounted && !_leaving) _hold = Timer(widget.duration, _dismiss);
  }

  @override
  void dispose() {
    _hold?.cancel();
    _c.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final hasAction = widget.actionLabel != null;

    final content = FadeTransition(
      opacity: _c,
      child: SlideTransition(
        position: _slide,
        child: Align(
          alignment: Alignment.topCenter,
          child: TopToastPill(
            message: widget.message,
            variant: widget.variant,
            actionLabel: widget.actionLabel,
            onAction: () => _dismiss(act: true),
          ),
        ),
      ),
    );

    // PaneScope will supply the raising pane once the screens split.
    final frame = WindowRegions(WindowLayout.of(context)).near;
    return Positioned(
      top: 12,
      left: frame.left,
      right: MediaQuery.sizeOf(context).width - frame.right,
      child: SafeArea(
        left: false,
        right: false,
        // Non-action toasts never eat taps; action toasts must be tappable.
        //
        // Which is also why [ToastDismissGestures] is fitted to the action
        // variant ONLY: giving it to a passive toast would mean the pill
        // accepting pointers, and the whole point of the `IgnorePointer` is
        // that a toast over a button never steals the press meant for it.
        child:
            hasAction
                ? ToastDismissGestures(
                  onHold: _holdFor,
                  onRelease: _resume,
                  onFlickAway: _dismiss,
                  child: ActionToastSlot(child: content),
                )
                : PassiveToastSlot(child: content),
      ),
    );
  }
}
