import 'package:flutter/widgets.dart';

import '../../../../theme/calm_tokens.dart';
import '../../../../theme/kallo_theme.dart';
import '../../nutrition/meal_block.dart';
import '../skeleton.dart';
import 'text_bone.dart';

class MealBone extends StatelessWidget {
  const MealBone({
    super.key,
    this.kcalPlacement = MealBlockKcal.titleRight,
    this.savedCard = false,
    this.titleWidth = 0.7,
  });

  final MealBlockKcal kcalPlacement;
  final bool savedCard;
  final double titleWidth;

  @override
  Widget build(BuildContext context) {
    final kcal = TextBone(savedCard ? dashMeta() : dashBody(), width: 62);
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Row(
          children: [
            Expanded(child: TextBone(dashBody(), widthFactor: titleWidth)),
            if (kcalPlacement == MealBlockKcal.titleRight) kcal,
            if (savedCard) const SizedBox(height: KalloSpacing.sp6),
          ],
        ),
        SizedBox(height: savedCard ? KalloSpacing.sp3 : KalloSpacing.sp2),
        const SkeletonBar(height: 6, radius: KalloRadii.pill),
        SizedBox(height: savedCard ? KalloSpacing.sp2 : 6),
        Row(
          mainAxisAlignment: MainAxisAlignment.spaceBetween,
          children: [
            if (kcalPlacement == MealBlockKcal.legendLeading) kcal,
            for (var i = 0; i < 3; i++) TextBone(dashCaption(), width: 46),
            if (kcalPlacement == MealBlockKcal.legendTrailing) kcal,
          ],
        ),
      ],
    );
  }
}
