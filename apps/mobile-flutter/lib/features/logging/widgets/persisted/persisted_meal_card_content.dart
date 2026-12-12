import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/material.dart';

import '../../../../shared/logic/display_format.dart';
import '../../logic/logging_spacing.dart';
import '../../../../shared/logic/macro_composition.dart';
import '../../../../shared/widgets/nutrition/meal_block.dart';
import '../../../../theme/calm_tokens.dart';
import '../../../../theme/kallo_colors.dart';
import '../../../../theme/kallo_theme.dart';
import '../../data/logging_models.dart';
import '../../logic/format.dart';
import '../cheat/cheat_meal_expanded_details.dart';
import 'persisted_meal_chevron_toggle.dart';
import 'persisted_meal_expanded_details.dart';

class PersistedMealCardContent extends StatelessWidget {
  const PersistedMealCardContent({
    super.key,
    required this.meal,
    required this.curvedExpand,
    required this.onToggle,
    this.borderRadius = const BorderRadius.all(
      Radius.circular(KalloRadii.card),
    ),
  });

  final PersistedMeal meal;

  /// The disclosure's single eased progress 0→1. EVERYTHING that moves when
  /// the card opens rides this one animation — the chevron's rotation, the
  /// details' height and fade, and the bar + legend the details push down —
  /// so no part of the card can lag another.
  final Animation<double> curvedExpand;
  final VoidCallback onToggle;

  /// The card's shape. Squared on the trailing side mid-swipe, so the card and
  /// the removal panel behind it meet on a straight seam — see [SwipeToRemove].
  final BorderRadius borderRadius;

  @override
  Widget build(BuildContext context) {
    final n = meal.nutrition;
    final composition = compositionFromGrams((
      protein: n.proteinG,
      carbohydrate: n.carbohydrateG,
      fat: n.fatG,
    ));

    final sliders = meal.cheatSliders;
    final hasDetails =
        !meal.isCheat || (sliders != null && sliders.spec.sliders.isNotEmpty);
    final kcal = fmtKcal(n.caloriesKcal, locale: localeOf(context));
    final alcohol = meal.alcoholG;
    return Container(
      padding: LoggingSpacing.card,
      decoration: BoxDecoration(
        color: KalloColors.elev,
        borderRadius: borderRadius,
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Semantics(
            button: meal.isCheat && hasDetails ? true : null,
            label:
                meal.isCheat && hasDetails
                    ? 'logging.cheatMealCard.toggleDetails'.tr()
                    : null,
            child: GestureDetector(
              behavior: HitTestBehavior.opaque,
              onTap: hasDetails ? onToggle : null,
              child: MealBlock(
                title: meal.rawInput,
                titleMaxLines: 4,
                segments: composition.segments,
                gramLabels: {
                  if (meal.isCheat || n.proteinG != null)
                    'protein': 'P ${fmtG(n.proteinG)}',
                  if (meal.isCheat || n.carbohydrateG != null)
                    'carbohydrate': 'C ${fmtG(n.carbohydrateG)}',
                  if (meal.isCheat || n.fatG != null)
                    'fat': 'F ${fmtG(n.fatG)}',
                },
                kcalLabel:
                    meal.isCheat && n.caloriesKcal != null ? '≈ $kcal' : kcal,
                kcalPlacement: MealBlockKcal.legendTrailing,
                titleTrailing:
                    !hasDetails
                        ? null
                        : PersistedMealChevronToggle(
                          expand: curvedExpand,
                          onTap: onToggle,
                        ),
                middle: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    if (meal.isCheat)
                      Text(
                        [
                          'logging.cheatMealCard.badge'.tr(),
                          if (alcohol != null && alcohol > 0)
                            "${'logging.cheatMealCard.alcoholShort'.tr()} ${fmtG(alcohol)}",
                        ].join(' · '),
                        style: dashMeta(),
                      ),
                    if (hasDetails)
                      SizeTransition(
                        sizeFactor: curvedExpand,
                        alignment: Alignment.topCenter,
                        child: FadeTransition(
                          opacity: curvedExpand,
                          child:
                              meal.isCheat
                                  ? CheatMealExpandedDetails(sliders: sliders!)
                                  : PersistedMealExpandedDetails(meal: meal),
                        ),
                      ),
                  ],
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }
}
