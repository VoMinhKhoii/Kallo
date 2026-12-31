import 'package:flutter/material.dart';

import '../../../../../shared/widgets/feedback/loading/load_swap.dart';
import '../../../../../theme/kallo_motion.dart';
import '../../../logic/progress/day_span.dart';
import '../../../logic/progress/progress_history.dart';
import 'progress_metrics.dart';
import 'progress_page.dart';
import 'progress_pending_page.dart';

extension TurnPage on PageController {
  void turnTo(BuildContext context, int page) {
    if (MediaQuery.disableAnimationsOf(context)) {
      jumpToPage(page);
      return;
    }
    animateToPage(
      page,
      duration: KalloMotion.scrollTo,
      curve: KalloEase.decelerate,
    );
  }
}

class ProgressPager extends StatelessWidget {
  const ProgressPager({
    super.key,
    required this.controller,
    required this.history,
    required this.view,
    required this.spans,
    required this.roomToAsk,
    required this.onPageChanged,
    required this.onSettled,
    required this.earlierFailed,
    required this.onRetryEarlier,
    required this.pageBuilder,
  });

  final PageController controller;
  final ProgressHistory history;
  final ProgressView view;
  final List<DaySpan> spans;
  final bool roomToAsk;
  final ValueChanged<int> onPageChanged;
  final VoidCallback onSettled;
  final bool earlierFailed;
  final VoidCallback onRetryEarlier;
  final ProgressPage Function(DaySpan span, double width, double gutter)
  pageBuilder;

  static const Curve _ease = Cubic(0.3, 0.9, 0.3, 1);
  static const double _gap = ProgressMetrics.cardGap;

  @override
  Widget build(BuildContext context) => LayoutBuilder(
    builder: (context, constraints) {
      final width = constraints.maxWidth;
      final pending = history.pendingSpan(view);
      final gutter = progressGutter(context, [
        for (final span in spans)
          if (span != pending)
            history.weightPage(view, span).axis(history.anchorKg),
      ]);
      final body = progressBodyHeight(view, width);
      return AnimatedContainer(
        duration:
            MediaQuery.disableAnimationsOf(context)
                ? Duration.zero
                : KalloMotion.emphasis,
        curve: _ease,
        height: ProgressMetrics.of(
          context,
        ).page(body: body, waiting: roomToAsk),
        child: OverflowBox(
          maxWidth: width + _gap,
          child: _pages(width, gutter, body, pending),
        ),
      );
    },
  );

  Widget _pages(double width, double gutter, double body, DaySpan? pending) =>
      NotificationListener<ScrollEndNotification>(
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
                  child: LoadSwap(
                    placeholder: _pending(body, failed: false),
                    child:
                        spans[index] != pending
                            ? pageBuilder(spans[index], width, gutter)
                            : earlierFailed
                            ? _pending(body, failed: true)
                            : null,
                  ),
                ),
              ),
        ),
      );

  Widget _pending(double body, {required bool failed}) => ProgressPendingPage(
    body: body,
    waiting: roomToAsk,
    failed: failed,
    onRetry: onRetryEarlier,
  );
}
