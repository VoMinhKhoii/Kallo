import 'package:flutter/widgets.dart';

import '../../../../../shared/widgets/feedback/skeleton.dart';
import '../../../../../shared/widgets/surface/kallo_primitives.dart';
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
        child: SkeletonPulse(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              SkeletonBar(width: 170, height: metrics.hero - 6, radius: 8),
              SizedBox(
                height:
                    ProgressMetrics.heroGap +
                    6 +
                    (waiting ? metrics.confirmRow : 0),
              ),
              if (body == ProgressMetrics.monthHeight) ...[
                SizedBox(height: metrics.daysHeader),
                for (var week = 0; week < 5; week++)
                  SizedBox(
                    height: ProgressMetrics.monthHeight / 5,
                    child: Row(
                      mainAxisAlignment: MainAxisAlignment.spaceAround,
                      children: [
                        for (var day = 0; day < 7; day++)
                          const SkeletonCircle(size: 34),
                      ],
                    ),
                  ),
              ] else
                const Expanded(
                  child: SkeletonBar(height: double.infinity, radius: 10),
                ),
            ],
          ),
        ),
      ),
    );
  }
}
