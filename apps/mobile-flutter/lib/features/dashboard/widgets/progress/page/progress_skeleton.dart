import 'package:flutter/widgets.dart';

import '../../../../../shared/logic/display_format.dart';
import '../../../../../shared/widgets/surface/kallo_primitives.dart';
import '../../../logic/progress/day_span.dart';
import '../days/days_card_placeholder.dart';
import '../weight/weight_card.dart';
import 'progress_metrics.dart';
import 'progress_nav.dart';

class ProgressSkeleton extends StatelessWidget {
  const ProgressSkeleton({super.key});

  @override
  Widget build(BuildContext context) {
    final metrics = ProgressMetrics.of(context);
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        IgnorePointer(
          child: ProgressNav(
            view: ProgressView.month,
            span: DaySpan.monthOf(utcDay(todayDateString())),
            onView: (_) {},
            onEarlier: () {},
            onLater: null,
          ),
        ),
        SizedBox(
          height: metrics.weightCard,
          child: const KalloCard(
            padding: EdgeInsets.all(ProgressMetrics.cardPadding),
            child: WeightCardPlaceholder(),
          ),
        ),
        const SizedBox(height: ProgressMetrics.cardGap),
        const DaysCardPlaceholder(),
      ],
    );
  }
}
