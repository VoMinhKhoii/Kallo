import 'package:flutter/painting.dart';

import '../../../../../theme/kallo_colors.dart';
import '../../../../../theme/kallo_gradients.dart';
import '../../../../../theme/kallo_palette.dart';

abstract final class SendFill {
  static BoxDecoration get disc => switch (KalloPalette.currentId) {
    KalloPaletteId.light => _solid(KalloColors.btn),
    KalloPaletteId.dark => _solid(KalloColors.accent),
    KalloPaletteId.aurora => const BoxDecoration(
      gradient: KalloGradients.brandSweep,
      shape: BoxShape.circle,
    ),
  };

  static Color get glyph =>
      KalloPalette.currentId == KalloPaletteId.light
          ? KalloColors.elev
          : KalloColors.onBrand;

  static BoxDecoration _solid(Color color) =>
      BoxDecoration(color: color, shape: BoxShape.circle);
}
