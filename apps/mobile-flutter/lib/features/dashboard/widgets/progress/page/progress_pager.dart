import 'package:flutter/material.dart';

import '../../../../../shared/regional/regional.dart';
import '../../../../../theme/kallo_motion.dart';
import '../../../logic/progress/day_span.dart';
import '../../../logic/progress/progress_history.dart';
import '../../../logic/progress/square_grid.dart';
import 'progress_metrics.dart';
import 'progress_page.dart';

class ProgressPager extends StatelessWidget {
  const ProgressPager({
    super.key,
    required this.controller,
    required this.history,
    required this.view,
    required this.spans,
    required this.onPageChanged,
    required this.onSettled,
    required this.pageBuilder,
  });

  final PageController controller;
  final ProgressHistory history;
  final ProgressView view;
  final List<DaySpan> spans;
  final ValueChanged<int> onPageChanged;
  final VoidCallback onSettled;
  final ProgressPage Function(DaySpan span, double width) pageBuilder;

  static const Curve _ease = Cubic(0.3, 0.9, 0.3, 1);
  static const double _gap = ProgressMetrics.cardGap;

  @override
  Widget build(BuildContext context) => LayoutBuilder(
    builder: (context, constraints) {
      final width = constraints.maxWidth;
      return AnimatedContainer(
        duration:
            MediaQuery.disableAnimationsOf(context)
                ? Duration.zero
                : KalloMotion.emphasis,
        curve: _ease,
        height: ProgressMetrics.of(context).page(
          body: _bodyHeight(context, width),
          waiting: history.waiting.isNotEmpty,
        ),
        child: OverflowBox(maxWidth: width + _gap, child: _pages(width)),
      );
    },
  );

  double _bodyHeight(BuildContext context, double width) =>
      view == ProgressView.month
          ? ProgressMetrics.monthHeight
          : SquareGrid(
            width: width - ProgressMetrics.cardPadding * 2,
            gutter: progressGutter(
              context,
              history.weightPage(spans.first).axis(history.anchorKg),
            ),
            span: spans.first,
            weekStart: context.regional.weekStart,
          ).height;

  Widget _pages(double width) => NotificationListener<ScrollEndNotification>(
    onNotification: (_) {
      onSettled();
      return false;
    },
    child: PageView.builder(
      controller: controller,
      reverse: true,
      clipBehavior: Clip.none,
      itemCount: spans.length,
      onPageChanged: onPageChanged,
      itemBuilder:
          (context, index) => Padding(
            padding: const EdgeInsets.symmetric(horizontal: _gap / 2),
            child: SingleChildScrollView(
              physics: const NeverScrollableScrollPhysics(),
              clipBehavior: Clip.none,
              child: pageBuilder(spans[index], width),
            ),
          ),
    ),
  );
}
