import 'package:flutter/widgets.dart';

import '../../../../../shared/widgets/feedback/skeleton.dart';
import '../../../../../shared/widgets/form/segmented/segmented_strip.dart';
import '../../../../../shared/widgets/form/segmented/segmented_tone.dart';
import '../../../../../shared/widgets/surface/kallo_primitives.dart';
import '../../../../../theme/kallo_theme.dart';
import '../weight/weight_card.dart';
import 'progress_metrics.dart';
import 'progress_nav.dart';

class ProgressSkeleton extends StatelessWidget {
  const ProgressSkeleton({super.key});

  @override
  Widget build(BuildContext context) {
    final metrics = ProgressMetrics.of(context);
    const padding = EdgeInsets.all(ProgressMetrics.cardPadding);
    return SkeletonPulse(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          SizedBox(
            height: ProgressNav.heightOf(context),
            child: Column(
              children: [
                SizedBox(
                  height: SegmentedStrip.target,
                  child: Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      const SkeletonBar(width: 72, height: 18, radius: 4),
                      SkeletonBar(
                        width: 136,
                        height: SegmentedStripTone.compact.height,
                        radius: KalloRadii.pill,
                      ),
                    ],
                  ),
                ),
                const SizedBox(height: 8),
                const SkeletonBar(width: 72, height: 18, radius: 4),
              ],
            ),
          ),
          SizedBox(
            height: metrics.weightCard,
            child: const KalloCard(
              padding: padding,
              child: WeightCardPlaceholder(),
            ),
          ),
          const SizedBox(height: ProgressMetrics.cardGap),
          SizedBox(
            height: metrics.daysCard(
              body: ProgressMetrics.monthHeight,
              waiting: false,
            ),
            child: KalloCard(
              padding: padding,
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
          ),
        ],
      ),
    );
  }
}
