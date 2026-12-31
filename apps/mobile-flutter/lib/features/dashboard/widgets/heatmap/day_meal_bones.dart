import 'package:flutter/widgets.dart';

import '../../../../shared/widgets/feedback/bones/meal_bone.dart';
import '../../../../shared/widgets/feedback/bones/text_bone.dart';
import '../../../../shared/widgets/feedback/skeleton.dart';
import '../../../../shared/widgets/nutrition/meal_block.dart';
import '../../../../theme/calm_tokens.dart';
import '../../../../theme/kallo_theme.dart';

class DayMealBones extends StatelessWidget {
  const DayMealBones({super.key});

  @override
  Widget build(BuildContext context) => SkeletonPulse(
    child: Padding(
      padding: const EdgeInsets.only(bottom: KalloSpacing.sp4),
      child: Column(
        children: [
          for (final width in const [0.7, 0.5])
            Padding(
              padding: const EdgeInsets.only(top: KalloSpacing.sp3),
              child: Column(
                spacing: KalloSpacing.sp3,
                children: [
                  TextBone(dashMeta(), width: 48),
                  MealBone(
                    kcalPlacement: MealBlockKcal.legendTrailing,
                    titleWidth: width,
                  ),
                ],
              ),
            ),
        ],
      ),
    ),
  );
}
