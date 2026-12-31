/// The app's motion tokens — durations and curves named by ROLE.
///
/// The palette, the type scale and the spacing rhythm all resolve to a small
/// named set; motion did not. It was 125 inline `Duration(milliseconds: N)`
/// literals across 34 distinct values, so "how long does a press take" had no
/// answer you could look up and no single place to change. The distribution was
/// already bimodal — 46 sites at 150 and 15 at 200 — which is the shape of a
/// system that exists but was never written down.
///
/// Name the role, not the number: a caller asking for [press] keeps working
/// when 150 turns out to be 140, and a reviewer can tell a considered duration
/// from a typed one.
library;

import 'dart:math' as math;

import 'package:flutter/animation.dart';
import 'package:flutter/physics.dart';

abstract final class KalloMotion {
  // ── Durations ─────────────────────────────────────────────────────────

  /// A correction the eye should not perceive as travel — re-pinning a
  /// scrolled tail, closing a gap a layout change just opened.
  static const Duration instant = Duration(milliseconds: 100);

  /// Every tap affordance: the scale dip and the press wash. The app's most
  /// common duration by a wide margin.
  static const Duration press = Duration(milliseconds: 150);

  /// A small state change in place — a chevron turning, a wash crossfading.
  static const Duration quick = Duration(milliseconds: 200);

  /// A card disclosing its own detail — the meal card opening its per-dish
  /// breakdown, and anything else that grows in place under a chevron.
  ///
  /// Deliberately NOT [quick]. At 200 the opening card read as a drawer being
  /// pulled rather than a row answering a tap; the iOS disclosure band is
  /// 160–180. The CLOSING direction runs at [press] instead — a disclosure
  /// closes faster than it opens, because the user has already read what is
  /// inside and is asking for it to get out of the way.
  static const Duration disclosure = Duration(milliseconds: 180);

  /// A control changing shape: a field taking focus, a card expanding.
  static const Duration emphasis = Duration(milliseconds: 300);

  /// Something arriving on screen for the first time.
  static const Duration entrance = Duration(milliseconds: 350);

  /// The date chip crossfading into the week strip and back.
  static const Duration morph = Duration(milliseconds: 340);

  /// One week of the strip paging under a swipe or a chevron.
  static const Duration page = Duration(milliseconds: 280);

  /// A deliberate journey down the feed to a new answer.
  static const Duration scrollTo = Duration(milliseconds: 400);

  /// How long a passive toast sits before it withdraws.
  static const Duration toast = Duration(milliseconds: 2200);

  /// The grace period on anything destructive — long enough to notice and
  /// reach, short enough that the feed is not lying about its contents.
  static const Duration undoWindow = Duration(seconds: 5);

  /// Between one item of a staggered entrance and the next.
  static const Duration stagger = Duration(milliseconds: 50);

  /// A banner arriving at or leaving the top edge — [TopToast].
  ///
  /// Deliberately between [quick] and [emphasis]: a banner is smaller than a
  /// panel and travels a shorter distance, so [entrance]'s 350 reads as slow
  /// on it. The number is the one the toast already used; naming it is what
  /// stops the next toast-shaped surface re-deciding from scratch.
  static const Duration banner = Duration(milliseconds: 260);

  static const Duration loadWait = Duration(milliseconds: 400);

  static const Duration loadKeep = Duration(milliseconds: 400);
}

/// The curves those durations run on. A separate class so a duration and a
/// curve can share a role name — `KalloMotion.press` and `KalloEase.press`.
abstract final class KalloEase {
  /// Press affordances: leave immediately, settle softly.
  static const Curve press = Curves.easeOut;

  /// The default for a change that starts and ends on screen.
  static const Curve standard = Curves.easeInOut;

  /// Something entering: quick off the mark, long settle.
  static const Curve enter = Curves.easeOutCubic;

  /// The mirror of [enter], for the same thing leaving: it commits to going
  /// immediately, so a closing panel is visibly gone before its duration is
  /// spent. Use it as the `reverseCurve` beside [enter] — reusing [enter] in
  /// reverse holds the panel near full height for half the close, which is
  /// exactly the lag it is supposed to remove.
  static const Curve exit = Curves.easeInCubic;

  /// The app's long decelerating tail, already spelled inline at the feed's
  /// scroll-to and the week pager.
  static const Curve decelerate = Cubic(0.16, 1, 0.3, 1);
}

abstract final class KalloSpring {
  static const SpringDescription control = SpringDescription(
    mass: 1,
    stiffness: 503.551,
    damping: 44.8799,
  );

  static const Duration _settles = Duration(milliseconds: 400);

  static SpringDescription settlingIn(Duration time) {
    final pace = _settles.inMicroseconds / time.inMicroseconds;
    return SpringDescription(
      mass: control.mass,
      stiffness: control.stiffness * pace * pace,
      damping: control.damping * pace,
    );
  }
}

class _Waiting extends Simulation {
  _Waiting(Duration wait, this._then)
    : _wait = wait.inMicroseconds / Duration.microsecondsPerSecond;

  final double _wait;
  final Simulation _then;

  double _since(double time) => math.max(0, time - _wait);

  @override
  double x(double time) => _then.x(_since(time));

  @override
  double dx(double time) => time < _wait ? 0 : _then.dx(_since(time));

  @override
  bool isDone(double time) => time >= _wait && _then.isDone(_since(time));
}

extension SpringTo on AnimationController {
  TickerFuture springTo(
    double target, {
    bool still = false,
    Duration wait = Duration.zero,
    SpringDescription spring = KalloSpring.control,
    Tolerance tolerance = Tolerance.defaultTolerance,
  }) {
    if (still) {
      value = target;
      return TickerFuture.complete();
    }
    final waits = wait > Duration.zero;
    final motion = SpringSimulation(
      spring,
      value,
      target,
      waits ? 0 : velocity,
      snapToEnd: true,
      tolerance: tolerance,
    );
    return animateWith(waits ? _Waiting(wait, motion) : motion);
  }
}
