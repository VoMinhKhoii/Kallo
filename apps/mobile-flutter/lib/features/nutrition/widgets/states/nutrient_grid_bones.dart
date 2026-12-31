import 'package:flutter/widgets.dart';

import '../../../../shared/widgets/feedback/bones/text_bone.dart';
import '../../../../shared/widgets/feedback/skeleton.dart';
import '../../../../theme/calm_tokens.dart';
import '../../../../theme/kallo_theme.dart';

class NutrientGridBones extends StatelessWidget {
  const NutrientGridBones({super.key});

  @override
  Widget build(BuildContext context) => Column(
    spacing: KalloSpacing.sp3,
    children: [
      for (var row = 0; row < 3; row++)
        Row(
          spacing: KalloSpacing.sp3,
          children: [for (var i = 0; i < 2; i++) Expanded(child: _card())],
        ),
    ],
  );

  Widget _card() => Container(
    padding: const EdgeInsets.all(KalloSpacing.sp3),
    decoration: BoxDecoration(
      color: kCardSurface,
      borderRadius: BorderRadius.circular(KalloRadii.containerLg),
      border: Border.all(color: kHairline),
    ),
    child: SkeletonPulse(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        spacing: KalloSpacing.sp2,
        children: [
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              TextBone(dashCaption(), width: 60),
              TextBone(dashCaption(), width: 28),
            ],
          ),
          const SkeletonBar(height: 3, radius: KalloRadii.pill),
          TextBone(dashCaption(), widthFactor: 0.6),
        ],
      ),
    ),
  );
}
