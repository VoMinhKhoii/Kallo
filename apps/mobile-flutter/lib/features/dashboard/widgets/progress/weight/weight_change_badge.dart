import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/widgets.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';

import '../../../../../theme/calm_tokens.dart';
import '../../../../../theme/kallo_colors.dart';
import '../../../logic/progress/weight_trend.dart';

class WeightChangeBadge extends StatelessWidget {
  const WeightChangeBadge({super.key, required this.change});

  final WeightChange change;

  @override
  Widget build(BuildContext context) {
    final color = switch (change.tone) {
      TrendTone.good => KalloColors.trendGood,
      TrendTone.bad => KalloColors.trendBad,
      TrendTone.neutral => kInkMuted,
    };
    final amount =
        '${change.kg.toStringAsFixed(1)} ${tr('dashboard.units.kg')}';
    return Semantics(
      label: tr(
        'dashboard.progressView.weight.${change.direction.name}',
        namedArgs: {'amount': amount},
      ),
      excludeSemantics: true,
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Icon(
            switch (change.direction) {
              TrendDirection.up => LucideIcons.trendingUp500,
              TrendDirection.down => LucideIcons.trendingDown500,
              TrendDirection.flat => LucideIcons.moveRight500,
            },
            size: MediaQuery.textScalerOf(context).scale(20),
            color: color,
          ),
          const SizedBox(width: 6),
          Text(amount, maxLines: 1, style: dashBody(color: color)),
        ],
      ),
    );
  }
}
