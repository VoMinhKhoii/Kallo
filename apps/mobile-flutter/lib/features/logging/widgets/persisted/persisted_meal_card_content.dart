import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/material.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';

import '../../../../shared/logic/display_format.dart';
import '../../../../shared/logic/macro_composition.dart';
import '../../../../shared/widgets/nutrition/meal_block.dart';
import '../../../../theme/kallo_colors.dart';
import '../../../../theme/kallo_theme.dart';
import '../../data/logging_models.dart';
import '../../logic/format.dart';
import '../../logic/logging_spacing.dart';

class PersistedMealCardContent extends StatelessWidget {
  const PersistedMealCardContent({
    super.key,
    required this.meal,
    required this.details,
    required this.expanded,
    required this.curvedExpand,
    required this.onToggle,
    this.borderRadius = const BorderRadius.all(
      Radius.circular(KalloRadii.card),
    ),
  });

  final PersistedMeal meal;
  final Widget? details;
  final bool expanded;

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

    final kcal = fmtKcal(n.caloriesKcal, locale: localeOf(context));
    return Container(
      decoration: BoxDecoration(
        color: KalloColors.elev,
        borderRadius: borderRadius,
      ),
      foregroundDecoration:
          meal.isCheat
              ? BoxDecoration(
                borderRadius: borderRadius,
                border: Border.all(
                  color: KalloColors.accent.withValues(alpha: 0.58),
                ),
              )
              : null,
      child: Semantics(
        button: details != null ? true : null,
        expanded: details != null ? expanded : null,
        label:
            meal.isCheat
                ? [
                  'logging.cheatMealCard.badge'.tr(),
                  if (details != null)
                    'logging.cheatMealCard.toggleDetails'.tr(),
                ].join(', ')
                : null,
        child: GestureDetector(
          behavior: HitTestBehavior.opaque,
          onTap: details != null ? onToggle : null,
          child: Padding(
            padding: const EdgeInsets.all(KalloSpacing.sp4),
            child: MealBlock(
              title: meal.rawInput,
              titleMaxLines: 4,
              segments: composition.segments,
              gramLabels: {
                if (meal.isCheat || n.proteinG != null)
                  'protein': 'P ${fmtG(n.proteinG)}',
                if (meal.isCheat || n.carbohydrateG != null)
                  'carbohydrate': 'C ${fmtG(n.carbohydrateG)}',
                if (meal.isCheat || n.fatG != null) 'fat': 'F ${fmtG(n.fatG)}',
              },
              kcalLabel:
                  meal.isCheat && n.caloriesKcal != null ? '≈ $kcal' : kcal,
              kcalPlacement: MealBlockKcal.legendTrailing,
              savedCard: true,
              titleTrailing:
                  details == null
                      ? null
                      : Padding(
                        padding: const EdgeInsetsDirectional.only(
                          start: KalloSpacing.sp3,
                        ),
                        child: SizedBox.square(
                          dimension: KalloSpacing.sp6,
                          child: RotationTransition(
                            turns: Tween<double>(
                              begin: 0,
                              end: 0.5,
                            ).animate(curvedExpand),
                            child: Icon(
                              LucideIcons.chevronDown300,
                              size: LoggingIcons.size,
                              color: KalloColors.textMuted,
                            ),
                          ),
                        ),
                      ),
              middle:
                  details == null
                      ? null
                      : SizeTransition(
                        sizeFactor: curvedExpand,
                        alignment: Alignment.topCenter,
                        child: FadeTransition(
                          opacity: curvedExpand,
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.stretch,
                            children: [
                              Divider(
                                height: LoggingSpacing.section * 2 + 1,
                                thickness: 1,
                                color: KalloColors.borderFaint,
                              ),
                              details!,
                            ],
                          ),
                        ),
                      ),
            ),
          ),
        ),
      ),
    );
  }
}
