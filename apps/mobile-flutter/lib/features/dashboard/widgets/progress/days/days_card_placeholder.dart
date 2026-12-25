import 'package:flutter/widgets.dart';

import '../../../../../shared/widgets/feedback/skeleton.dart';
import '../../../../../shared/widgets/surface/kallo_primitives.dart';
import '../../../../../theme/kallo_theme.dart';
import '../page/progress_metrics.dart';

class DaysCardPlaceholder extends StatelessWidget {
  const DaysCardPlaceholder({
    super.key,
    this.body = ProgressMetrics.monthHeight,
    this.waiting = false,
  });

  final double body;
  final bool waiting;

  @override
  Widget build(BuildContext context) {
    final metrics = ProgressMetrics.of(context);
    return SizedBox(
      height: metrics.daysCard(body: body, waiting: waiting),
      child: KalloCard(
        padding: const EdgeInsets.all(ProgressMetrics.cardPadding),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            SkeletonBar(width: 170, height: metrics.hero - 6, radius: 8),
            const SizedBox(height: KalloSpacing.sp4 + 6),
            const Expanded(
              child: SkeletonBar(height: double.infinity, radius: 10),
            ),
          ],
        ),
      ),
    );
  }
}
