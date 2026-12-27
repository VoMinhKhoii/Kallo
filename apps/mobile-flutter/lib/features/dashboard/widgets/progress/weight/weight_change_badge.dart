import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/widgets.dart';

import '../../../../../shared/widgets/badges/trend_badge.dart';
import '../../../logic/progress/weight_trend.dart';

class WeightChangeBadge extends StatelessWidget {
  const WeightChangeBadge({super.key, required this.change});

  final WeightChange change;

  @override
  Widget build(BuildContext context) {
    final amount =
        '${change.kg.toStringAsFixed(1)} ${tr('dashboard.units.kg')}';
    return TrendBadge(
      direction: change.direction,
      tone: change.tone,
      amount: amount,
      label: tr(
        'dashboard.progressView.weight.${change.direction.name}',
        namedArgs: {'amount': amount},
      ),
    );
  }
}
