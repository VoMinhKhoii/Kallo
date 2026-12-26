import 'package:flutter/widgets.dart';

import '../../../theme/calm_tokens.dart';
import '../../../theme/kallo_colors.dart';
import '../../../theme/kallo_shapes.dart';
import '../sheet/kallo_sheet.dart' show kSheetRadius;

class KalloMenuSurface extends StatelessWidget {
  const KalloMenuSurface({super.key, required this.child});

  final Widget child;

  @override
  Widget build(BuildContext context) => DecoratedBox(
    decoration: ShapeDecoration(
      color: KalloColors.sheet,
      shape: KalloShapes.squircle(kSheetRadius),
      shadows: kCardShadows,
    ),
    child: ClipRSuperellipse(
      borderRadius: BorderRadius.circular(kSheetRadius),
      child: child,
    ),
  );
}

class KalloMenuHairline extends StatelessWidget {
  const KalloMenuHairline({super.key});

  @override
  Widget build(BuildContext context) =>
      SizedBox(height: 1, child: ColoredBox(color: kHairline));
}
