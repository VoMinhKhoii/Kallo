import 'dart:math' as math;
import 'dart:ui' show lerpDouble;

import 'package:flutter/widgets.dart';

import '../../../../../theme/kallo_theme.dart';
import 'mode_label.dart';

class ComposerBarLayout {
  ComposerBarLayout.resolve(
    BuildContext context, {
    required double width,
    required String mode,
    required bool camera,
    required this.growth,
  }) : labelRight = camera ? KalloIcons.hit : 0,
       _restLabel = math.min(
         ComposerModeLabel.widthOf(context, mode),
         width -
             inset * 2 -
             KalloIcons.hit -
             (camera ? KalloIcons.hit : 0) -
             _leastField,
       ),
       _grownLabel =
           width -
           inset * 2 -
           KalloIcons.hit * 2 -
           (camera ? KalloIcons.hit : 0);

  static const double inset = KalloSpacing.sp1;
  static const double _leastField = KalloIcons.hit * 2;
  static const double _rowsApartAt = 0.6;

  final double growth;
  final double labelRight;
  final double _restLabel;
  final double _grownLabel;

  double get shift => -KalloIcons.hit * growth;

  bool get twoRows => growth >= _rowsApartAt;

  double get secondRow =>
      ((growth - _rowsApartAt) / (1 - _rowsApartAt)).clamp(0.0, 1.0);

  double get labelMaxWidth => lerpDouble(_restLabel, _grownLabel, secondRow)!;

  double get hintEnd =>
      twoRows ? KalloSpacing.sp5 : inset + labelRight - shift + _restLabel;
}
