import 'dart:math' as math;
import 'dart:ui' show lerpDouble;

import '../../../../../theme/kallo_theme.dart';

class ComposerBarLayout {
  const ComposerBarLayout({
    required this.width,
    required this.labelWidth,
    required this.camera,
    required this.typed,
    required this.named,
    required double growth,
  }) : _growth = growth;

  static const double inset = KalloSpacing.sp1;
  static const double _besidePlus = KalloSpacing.sp8;
  static const double _leastField = KalloIcons.hit * 2;
  static const double _rowsApartAt = 0.6;

  final double width;
  final double labelWidth;
  final bool camera;
  final bool typed;
  final bool named;
  final double _growth;

  double get labelRight => camera ? KalloIcons.hit : 0;

  double get buttonShift => -KalloIcons.hit * _growth;

  double get secondRowHeight => KalloIcons.hit * _growth;

  double get levelShown =>
      ((_growth - _rowsApartAt) / (1 - _rowsApartAt)).clamp(0.0, 1.0);

  double get labelOpacity => typed ? levelShown : 1;

  double get labelMaxWidth =>
      lerpDouble(_restLabel, _besideLabel - KalloIcons.hit, levelShown)!;

  double get fieldShift => _besidePlus * (1 - _growth);

  double get fieldInset =>
      typed ? 0 : fieldShift + (twoRows ? 0 : _besideField);

  double get textEnd =>
      typed || twoRows
          ? KalloSpacing.sp5
          : named
          ? 0
          : _restLabel;

  double get _besideField =>
      inset + labelRight - buttonShift + (named ? _restLabel : 0);

  bool get twoRows => _growth >= _rowsApartAt;

  double get _besideLabel => width - inset * 2 - KalloIcons.hit - labelRight;

  double get _restLabel => math.min(labelWidth, _besideLabel - _leastField);
}
