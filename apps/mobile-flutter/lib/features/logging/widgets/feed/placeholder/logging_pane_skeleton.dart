import 'package:flutter/widgets.dart';

import '../../../../../shared/widgets/feedback/bones/text_bone.dart';
import '../../../../../shared/widgets/feedback/skeleton.dart';
import '../../../../../shared/widgets/panes/pane_insets.dart';
import '../../../../../shared/widgets/panes/pane_slot.dart';
import '../../../../../shared/widgets/panes/two_pane_scaffold.dart';
import '../../../../../shared/widgets/surface/kallo_primitives.dart';
import '../../../../../theme/calm_tokens.dart';
import '../../../../../theme/kallo_theme.dart';
import '../../../logic/logging_spacing.dart';
import '../../days/log_calendar_day.dart';
import 'feed_placeholder.dart';
import 'loading_skeletons.dart';

class LoggingPaneSkeleton extends StatelessWidget {
  const LoggingPaneSkeleton({super.key});

  @override
  Widget build(BuildContext context) => Screen(
    bounded: true,
    glow: true,
    bottom: false,
    child: TwoPaneScaffold(
      single: const FeedPlaceholder(),
      far: Padding(
        padding: const EdgeInsets.symmetric(horizontal: KalloSpacing.sp3),
        child: SkeletonPulse(child: _days()),
      ),
      near: SingleChildScrollView(
        padding: paneInsets(
          context,
          slot: PaneSlot.near,
          top: LoggingSpacing.block,
        ),
        child: const Column(
          spacing: LoggingSpacing.block,
          children: [MacroSummarySkeleton(), LoggingDaySkeleton()],
        ),
      ),
    ),
  );

  Widget _days() => Column(
    crossAxisAlignment: CrossAxisAlignment.stretch,
    children: [
      SizedBox(
        height: KalloIcons.hit,
        child: Align(
          alignment: Alignment.centerLeft,
          child: TextBone(kSectionHeader(), width: 120),
        ),
      ),
      Padding(
        padding: const EdgeInsets.only(top: 10, bottom: 21),
        child: Row(
          mainAxisAlignment: MainAxisAlignment.spaceAround,
          children: [
            for (var i = 0; i < 7; i++)
              Column(
                spacing: 4,
                children: [
                  TextBone(dashCaption(), width: 24),
                  const SkeletonCircle(size: LogCalendarDay.ring),
                ],
              ),
          ],
        ),
      ),
      for (var i = 0; i < 7; i++)
        Expanded(
          child: Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              TextBone(dashBody(), width: 72),
              TextBone(dashBody(), width: 64),
            ],
          ),
        ),
    ],
  );
}
