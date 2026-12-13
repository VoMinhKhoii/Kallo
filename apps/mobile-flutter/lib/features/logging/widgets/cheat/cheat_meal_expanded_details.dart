import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/widgets.dart';

import '../../../../theme/calm_tokens.dart';
import '../../data/logging_models.dart';
import '../../logic/format.dart';
import '../../logic/logging_spacing.dart';
import '../../logic/slider_nutrition.dart';

class CheatMealExpandedDetails extends StatelessWidget {
  const CheatMealExpandedDetails({super.key, required this.meal});

  final PersistedMeal meal;

  @override
  Widget build(BuildContext context) {
    final saved = meal.cheatSliders;
    final rows = [
      if (saved != null)
        for (final slider in saved.spec.sliders)
          (
            slider.label,
            activeAnchorLabel(
              slider,
              saved.levels[slider.key] ?? slider.defaultLevel,
            ),
          ),
      if ((meal.alcoholG ?? 0) > 0)
        ('logging.cheatMealCard.alcohol'.tr(), fmtG(meal.alcoholG)),
    ];
    return Padding(
      padding: const EdgeInsets.only(top: LoggingSpacing.section),
      child: Column(
        children: [
          for (final (name, value) in rows)
            Padding(
              padding: const EdgeInsets.symmetric(vertical: LoggingSpacing.row),
              child: Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Expanded(child: Text(name, style: dashBody())),
                  const SizedBox(width: LoggingSpacing.block),
                  Expanded(
                    child: Text(
                      value,
                      textAlign: TextAlign.end,
                      style: dashMeta(),
                    ),
                  ),
                ],
              ),
            ),
        ],
      ),
    );
  }
}
