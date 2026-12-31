import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/material.dart';

import '../../../../shared/widgets/feedback/bones/meal_bone.dart';
import '../../../../shared/widgets/feedback/bones/text_bone.dart';
import '../../../../shared/widgets/feedback/skeleton.dart';
import '../../../../shared/widgets/list/grouped_list_card.dart';
import '../../../../shared/widgets/nutrition/meal_block.dart';
import '../../../../theme/calm_tokens.dart';
import '../../../../theme/kallo_theme.dart';
import '../../logic/circle_spacing.dart';
import '../feed/feed_rhythm.dart';

class CircleWallSkeleton extends StatelessWidget {
  const CircleWallSkeleton({this.rows = 3, super.key});

  final int rows;

  @override
  Widget build(BuildContext context) {
    return Semantics(
      label: tr('groups.wall.loading'),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          SkeletonPulse(child: TextBone(kGroupLabel(), width: 44)),
          const SizedBox(height: KalloSpacing.sp3),
          GroupedListCard(
            separatorInset: kContentRail,
            children: [
              for (var i = 0; i < rows; i++)
                Padding(
                  padding: EdgeInsets.only(
                    top: i == 0 ? KalloSpacing.sp3 : KalloSpacing.sp4,
                    bottom: i == rows - 1 ? 0 : KalloSpacing.sp1,
                  ),
                  child: SkeletonPulse(
                    child: _post(titleWidth: i.isEven ? 0.9 : 0.7),
                  ),
                ),
            ],
          ),
        ],
      ),
    );
  }

  Widget _post({required double titleWidth}) => Row(
    crossAxisAlignment: CrossAxisAlignment.start,
    children: [
      const SkeletonCircle(size: kPostAvatar),
      const SizedBox(width: KalloSpacing.sp3),
      Expanded(
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            TextBone(dashName(), width: 136),
            const SizedBox(height: kFeedTight),
            MealBone(
              kcalPlacement: MealBlockKcal.legendLeading,
              titleWidth: titleWidth,
            ),
            const SizedBox(
              height: KalloIcons.hit,
              child: Row(
                spacing: KalloSpacing.sp6,
                children: [
                  SkeletonCircle(size: KalloIcons.action),
                  SkeletonCircle(size: KalloIcons.action),
                  SkeletonBar(width: 88, height: 12, radius: KalloRadii.pill),
                ],
              ),
            ),
          ],
        ),
      ),
    ],
  );
}
