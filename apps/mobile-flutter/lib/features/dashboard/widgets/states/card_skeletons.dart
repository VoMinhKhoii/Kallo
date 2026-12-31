import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/material.dart';

import '../../../../models/nutrition/nutrition_enums.dart';
import '../../../../shared/logic/display_format.dart';
import '../../../../shared/widgets/feedback/bones/meal_bone.dart';
import '../../../../shared/widgets/feedback/bones/text_bone.dart';
import '../../../../shared/widgets/feedback/kallo_refresh.dart';
import '../../../../shared/widgets/feedback/skeleton.dart';
import '../../../../shared/widgets/gauge/calorie_dial.dart';
import '../../../../shared/widgets/feedback/bones/dial_bones.dart';
import '../../../../shared/widgets/surface/kallo_primitives.dart';
import '../../../../shared/widgets/typography/section_header_row.dart';
import '../../../../theme/calm_tokens.dart';
import '../../../../theme/kallo_theme.dart';
import '../../logic/dashboard_spacing.dart';
import '../../logic/today_dial_layout.dart';
import '../progress/page/progress_nav.dart';
import '../progress/page/progress_skeleton.dart';
import 'dashboard_pane_skeleton.dart';
import 'pending_week.dart';

class TodayCardSkeleton extends StatelessWidget {
  const TodayCardSkeleton({super.key, required this.dateLabel, this.goal});

  final String dateLabel;
  final MacroGoal? goal;

  @override
  Widget build(BuildContext context) => Semantics(
    label: tr('common.loading'),
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        SectionHeaderRow(title: dateLabel),
        const SizedBox(height: DashboardSpacing.block),
        LayoutBuilder(
          builder:
              (context, constraints) =>
                  todayDialsInOneRow(context, constraints.maxWidth)
                      ? MacroDialBones(
                        centered: true,
                        calorieRadius: kCalorieDialRadius,
                        goal: goal,
                      )
                      : Column(
                        crossAxisAlignment: CrossAxisAlignment.stretch,
                        children: [
                          CalorieDialBone(goal: goal),
                          const SizedBox(height: DashboardSpacing.block),
                          const MacroDialBones(),
                        ],
                      ),
        ),
        const SizedBox(height: DashboardSpacing.sectionBreak),
        Row(
          children: [
            Expanded(
              child: SectionHeaderRow(title: tr('dashboard.recentMeals')),
            ),
            SkeletonPulse(child: TextBone(dashMeta(), width: 52)),
          ],
        ),
        const SizedBox(height: DashboardSpacing.block),
        KalloCard(
          padding: DashboardSpacing.rowCard,
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              for (final (i, width) in const [0.8, 0.6, 0.7].indexed) ...[
                if (i > 0) Divider(height: 1, thickness: 1, color: kHairline),
                Padding(
                  padding: const EdgeInsets.symmetric(
                    vertical: DashboardSpacing.section,
                  ),
                  child: SkeletonPulse(child: MealBone(titleWidth: width)),
                ),
              ],
            ],
          ),
        ),
      ],
    ),
  );
}

class DashboardSkeleton extends StatelessWidget {
  const DashboardSkeleton({super.key, required this.onRefresh});

  final Future<void> Function() onRefresh;

  @override
  Widget build(BuildContext context) {
    final day = [
      PendingWeek(todayDate: todayDateString()),
      TodayCardSkeleton(dateLabel: tr('dashboard.today')),
    ];
    final single = KalloRefreshableScroll(
      onRefresh: onRefresh,
      slivers:
          (bottomInset) => [
            SliverPadding(
              padding: EdgeInsets.only(
                left: KalloSpacing.sp3,
                right: KalloSpacing.sp3,
                top: KalloSpacing.sp2,
                bottom: bottomInset,
              ),
              sliver: SliverList(
                delegate: SliverChildListDelegate([
                  ...day,
                  SizedBox(
                    height:
                        DashboardSpacing.sectionBreak - ProgressNav.trackInset,
                  ),
                  const ProgressSkeleton(),
                ]),
              ),
            ),
          ],
    );
    return DashboardPaneSkeleton(
      onRefresh: onRefresh,
      single: single,
      day: day,
    );
  }
}
