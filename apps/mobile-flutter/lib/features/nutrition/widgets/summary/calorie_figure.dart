import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/material.dart';

import '../../../../models/trend.dart';
import '../../../../shared/widgets/badges/trend_badge.dart';
import '../../../../theme/calm_tokens.dart';
import '../../../../theme/kallo_theme.dart';
import '../../logic/overview/calorie_change.dart';
import '../../logic/helpers.dart';

class CalorieFigure extends StatelessWidget {
  const CalorieFigure({
    super.key,
    required this.value,
    required this.dates,
    required this.locale,
    this.change,
  });

  final double? value;
  final String dates;
  final String locale;
  final CalorieChange? change;

  @override
  Widget build(BuildContext context) {
    final value = this.value;
    final change = this.change;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Expanded(
              child: Row(
                crossAxisAlignment: CrossAxisAlignment.baseline,
                textBaseline: TextBaseline.alphabetic,
                children: [
                  Flexible(
                    child: FittedBox(
                      fit: BoxFit.scaleDown,
                      alignment: Alignment.centerLeft,
                      child: Text(
                        value == null
                            ? '—'
                            : formatLocalizedNumber(value, locale),
                        maxLines: 1,
                        softWrap: false,
                        style: dashHero(),
                      ),
                    ),
                  ),
                  const SizedBox(width: KalloSpacing.sp2),
                  Text(tr('nutrition.rhythm.calories'), style: dashBody()),
                ],
              ),
            ),
            if (change != null) ...[
              const SizedBox(width: KalloSpacing.sp2),
              _badge(change),
            ],
          ],
        ),
        const SizedBox(height: KalloSpacing.sp1),
        Text(dates, style: dashMeta()),
      ],
    );
  }

  Widget _badge(CalorieChange change) {
    final amount =
        '${formatLocalizedNumber(change.kcal.roundToDouble(), locale)} '
        '${tr('nutrition.rhythm.calories')}';
    return TrendBadge(
      direction: change.direction,
      tone: change.tone,
      amount: amount,
      label: [
        tr(
          'nutrition.change.${change.direction.name}',
          namedArgs: {'amount': amount},
        ),
        if (change.tone != TrendTone.neutral)
          tr('nutrition.change.${change.tone.name}'),
      ].join(', '),
    );
  }
}
