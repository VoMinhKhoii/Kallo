import 'package:flutter/material.dart';

import '../../../../../models/nutrition/nutrition_enums.dart';
import '../../../../../shared/widgets/feedback/bones/meal_bone.dart';
import '../../../../../shared/widgets/feedback/bones/text_bone.dart';
import '../../../../../shared/widgets/feedback/loading/load_gate.dart';
import '../../../../../shared/widgets/feedback/skeleton.dart';
import '../../../../../shared/widgets/gauge/calorie_dial.dart';
import '../../../../../shared/widgets/feedback/bones/dial_bones.dart';
import '../../../../../shared/widgets/gauge/macros/macro_dial_row.dart';
import '../../../../../shared/widgets/nutrition/meal_block.dart';
import '../../../../../theme/calm_tokens.dart';
import '../../../../../theme/kallo_colors.dart';
import '../../../../../theme/kallo_motion.dart';
import '../../../../../theme/kallo_theme.dart';
import '../../../logic/log_window.dart';
import '../../../logic/logging_spacing.dart';
import '../summary/macro_bar_rows.dart';

class MacroSummarySkeleton extends StatelessWidget {
  const MacroSummarySkeleton({super.key, this.goal});

  final MacroGoal? goal;

  @override
  Widget build(BuildContext context) => LayoutBuilder(
    builder: (context, constraints) {
      if (!logMacroBars(context)) {
        return MacroDialBones.compact(
          goal: goal,
          calorieRadius: compactCalorieDialRadius(
            calorieDialRoom(constraints.maxWidth),
          ),
        );
      }
      return Row(
        children: [
          CalorieDialBone.compact(
            radius: kCompactCalorieDialRadius,
            goal: goal,
          ),
          const SizedBox(width: kMacroBarsGap),
          const Expanded(child: MacroBarRows.loading()),
        ],
      );
    },
  );
}

class LoggingDaySkeleton extends StatelessWidget {
  const LoggingDaySkeleton({super.key});

  @override
  Widget build(BuildContext context) => AnimatedOpacity(
    opacity: MarksVisible.of(context) ? 1 : 0,
    duration: KalloMotion.quick,
    curve: KalloEase.standard,
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        _turn(bubble: 0.62),
        const SizedBox(height: LoggingSpacing.turn),
        _turn(bubble: 0.48),
      ],
    ),
  );

  Widget _turn({required double bubble}) {
    final line = Expanded(
      child: Divider(color: KalloColors.borderFaint, height: 1, thickness: 1),
    );
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Row(
          children: [
            line,
            Padding(
              padding: const EdgeInsets.symmetric(horizontal: KalloSpacing.sp3),
              child: SkeletonPulse(child: TextBone(dashMeta(), width: 52)),
            ),
            line,
          ],
        ),
        const SizedBox(height: LoggingSpacing.turn),
        FractionallySizedBox(
          widthFactor: bubble,
          alignment: Alignment.centerRight,
          child: Container(
            padding: const EdgeInsets.symmetric(
              horizontal: KalloSpacing.sp3_5,
              vertical: KalloSpacing.sp2_5,
            ),
            decoration: BoxDecoration(
              color: KalloColors.hover,
              borderRadius: const BorderRadius.only(
                topLeft: Radius.circular(KalloRadii.xxl),
                topRight: Radius.circular(KalloRadii.xxl),
                bottomLeft: Radius.circular(KalloRadii.xxl),
                bottomRight: Radius.circular(4),
              ),
            ),
            child: SkeletonPulse(child: TextBone(dashBody(), widthFactor: 1)),
          ),
        ),
        const SizedBox(height: LoggingSpacing.turn),
        Container(
          padding: const EdgeInsets.all(KalloSpacing.sp4),
          decoration: BoxDecoration(
            color: KalloColors.elev,
            borderRadius: BorderRadius.circular(KalloRadii.card),
          ),
          child: SkeletonPulse(
            child: MealBone(
              kcalPlacement: MealBlockKcal.legendTrailing,
              savedCard: true,
              titleWidth: bubble,
            ),
          ),
        ),
        const SizedBox(height: LoggingSpacing.actions + LoggingIcons.hit),
      ],
    );
  }
}
