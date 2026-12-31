import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/widgets.dart';

import '../../../../../shared/widgets/feedback/loading/load_swap.dart';
import '../../../../../shared/widgets/feedback/inline_retry.dart';
import '../../../../../shared/widgets/feedback/skeleton.dart';
import '../../../../../shared/widgets/surface/kallo_primitives.dart';
import '../../../../../theme/kallo_theme.dart';
import '../../../logic/progress/weight_load.dart';
import '../../../logic/progress/weight_trend.dart';
import '../page/progress_hero.dart';
import '../page/progress_metrics.dart';
import 'weight_change_badge.dart';
import 'weight_plot.dart';
import 'weight_scale.dart';

class WeightCard extends StatelessWidget {
  const WeightCard({
    super.key,
    required this.page,
    required this.scale,
    required this.isLatest,
    required this.load,
    required this.picked,
    required this.pickedLabel,
    required this.onPick,
    required this.onRetry,
  });

  final WeightPage page;
  final WeightScale scale;
  final bool isLatest;
  final WeightLoad load;
  final DateTime? picked;
  final String? pickedLabel;
  final ValueChanged<DateTime> onPick;
  final VoidCallback onRetry;

  @override
  Widget build(BuildContext context) => SizedBox(
    height: ProgressMetrics.of(context).weightCard,
    child: KalloCard(
      padding: const EdgeInsets.all(ProgressMetrics.cardPadding),
      child: LoadSwap(
        placeholder: const WeightCardPlaceholder(),
        child: switch (load) {
          WeightLoad.ready || WeightLoad.settling => _body(),
          WeightLoad.loading => null,
          WeightLoad.failed => Center(
            child: FittedBox(
              fit: BoxFit.scaleDown,
              child: SizedBox(
                width: scale.width,
                child: InlineRetry(
                  message: tr('dashboard.progressLoadError'),
                  onRetry: onRetry,
                ),
              ),
            ),
          ),
        },
      ),
    ),
  );

  Widget _body() {
    final change = load == WeightLoad.settling ? null : page.change;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        ProgressHero(
          figure: figureOf(page, picked, isLatest: isLatest),
          unit: tr('dashboard.units.kg'),
          date: pickedLabel,
          trailing: change == null ? null : WeightChangeBadge(change: change),
        ),
        const SizedBox(height: ProgressMetrics.heroGap),
        WeightPlot(
          page: page,
          scale: scale,
          picked: picked,
          onPick: onPick,
          spoken:
              isLatest && page.lastKnown == null && page.points.isEmpty
                  ? tr('dashboard.noWeightData')
                  : null,
        ),
      ],
    );
  }

  static String figureOf(
    WeightPage page,
    DateTime? picked, {
    required bool isLatest,
  }) {
    final shown =
        picked != null
            ? page.on(picked)
            : page.points.lastOrNull ?? (isLatest ? page.lastKnown : null);
    return shown?.kg.toStringAsFixed(1) ?? ProgressHero.noFigure;
  }
}

class WeightCardPlaceholder extends StatelessWidget {
  const WeightCardPlaceholder({super.key});

  @override
  Widget build(BuildContext context) {
    final metrics = ProgressMetrics.of(context);
    return SkeletonPulse(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          SkeletonBar(width: 110, height: metrics.hero - 6, radius: 8),
          const SizedBox(height: KalloSpacing.sp4 + 6),
          SkeletonBar(height: metrics.plot, radius: 10),
        ],
      ),
    );
  }
}
