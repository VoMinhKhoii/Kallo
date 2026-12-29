import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/widgets.dart';

import '../../../../../shared/widgets/feedback/inline_retry.dart';
import '../../../../../shared/widgets/feedback/skeleton.dart';
import '../../../../../shared/widgets/surface/kallo_primitives.dart';
import '../days/days_card_placeholder.dart';
import '../weight/weight_card.dart';
import 'progress_metrics.dart';

class ProgressPendingPage extends StatelessWidget {
  const ProgressPendingPage({
    super.key,
    required this.body,
    required this.waiting,
    required this.failed,
    required this.onRetry,
  });

  final double body;
  final bool waiting;
  final bool failed;
  final VoidCallback onRetry;

  @override
  Widget build(BuildContext context) {
    final cards = Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        SizedBox(
          height: ProgressMetrics.of(context).weightCard,
          child: KalloCard(
            padding: const EdgeInsets.all(ProgressMetrics.cardPadding),
            child:
                failed
                    ? Center(
                      child: FittedBox(
                        fit: BoxFit.scaleDown,
                        child: InlineRetry(
                          message: tr('dashboard.sectionErrorTitle'),
                          onRetry: onRetry,
                        ),
                      ),
                    )
                    : const WeightCardPlaceholder(),
          ),
        ),
        if (!failed) ...[
          const SizedBox(height: ProgressMetrics.cardGap),
          DaysCardPlaceholder(body: body, waiting: waiting),
        ],
      ],
    );
    return failed ? cards : SkeletonPulse(child: cards);
  }
}
