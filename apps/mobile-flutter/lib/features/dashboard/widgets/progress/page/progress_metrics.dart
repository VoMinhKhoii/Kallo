import 'dart:math' as math;

import 'package:flutter/widgets.dart';

import '../../../../../theme/calm_tokens.dart';
import '../../../../../theme/kallo_theme.dart';
import '../../../../../theme/text_metrics.dart';

class ProgressMetrics {
  ProgressMetrics.of(BuildContext context)
    : this(MediaQuery.textScalerOf(context));

  ProgressMetrics(this.scaler);

  final TextScaler scaler;

  static const double cardPadding = KalloSpacing.sp4;
  static const double cardGap = KalloSpacing.sp3;
  static const double heroGap = KalloSpacing.sp4;
  static const double plotTop = 8;
  static const double plotHeight = 112;
  static const double monthHeight = 210;
  static const double minGutter = 27;
  static const double legendTuck = 8;

  double get metaLine => lineBoxHeight(dashMeta(), scaler);
  double get hero => lineBoxHeight(dashHero(), scaler);
  double get confirmRow =>
      math.max(KalloIcons.hit, lineBoxHeight(dashBody(), scaler));
  double get legend => math.max(KalloIcons.hit, metaLine);

  double get tickTop => plotTop + plotHeight + 13;
  double get plot => tickTop + metaLine + 1;
  double get daysHeader => metaLine + 6;

  double get weightCard => cardPadding * 2 + hero + heroGap + plot;

  double daysCard({required double body, required bool waiting}) =>
      cardPadding * 2 +
      hero +
      heroGap +
      (waiting ? confirmRow : 0) +
      daysHeader +
      body +
      KalloSpacing.sp1 +
      legend -
      legendTuck;

  double page({required double body, required bool waiting}) =>
      weightCard + cardGap + daysCard(body: body, waiting: waiting);
}
