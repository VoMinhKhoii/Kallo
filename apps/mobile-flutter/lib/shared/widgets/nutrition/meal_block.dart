import 'package:flutter/material.dart';

import '../../../theme/calm_tokens.dart';
import '../../../theme/kallo_theme.dart';
import '../../logic/display_format.dart';
import '../../logic/text_fit/meal_title_fit.dart';
import '../../logic/macro_composition.dart';
import 'composition_bar.dart';
import 'macro_legend.dart';

/// Where the kcal figure sits in a [MealBlock].
///
/// Own meals (Recent meals, the logging feed card) put kcal (Value) at the
/// TITLE row's right or the LEGEND's right; Circle posts lead the legend
/// with it. One anatomy, two documented placements.
enum MealBlockKcal { titleRight, legendLeading, legendTrailing }

/// The shared meal-block anatomy (native pass, 2026-08-31):
/// meal text (Body) → 6px calorie-share bar → legend row with 14px macro food
/// glyphs + Caption muted gram labels. Used by Recent meals, the logging feed
/// card and Circle posts — same bones, different kcal placement.
class MealBlock extends StatelessWidget {
  const MealBlock({
    super.key,
    required this.title,
    required this.segments,
    required this.gramLabels,
    this.kcalLabel,
    this.kcalPlacement = MealBlockKcal.titleRight,
    this.compactNutrition = false,
    this.titleMaxLines = 2,
    this.titleTrailing,
    this.middle,
  });

  /// The meal text — Body regular ink (no serif; the greeting is the app's
  /// only serif moment).
  ///
  /// Rendered with its first letter capitalised. It is the user's raw
  /// composer input, which arrives lower-case as often as not; since every
  /// meal card in the app is this widget, doing it here is what makes "every
  /// meal card" one edit rather than four.
  final String title;

  /// Calorie-share segments for the 6px compact bar (sum to 1).
  final List<CompositionSegment> segments;

  /// Gram label per macro key, in [kCompositionKeys] order where present —
  /// e.g. {'protein': 'P 28g', 'carbohydrate': 'C 52g', 'fat': 'F 9g'}.
  final Map<String, String> gramLabels;

  /// "420 kcal" — omit to drop the figure entirely.
  final String? kcalLabel;
  final MealBlockKcal kcalPlacement;
  final bool compactNutrition;

  final int titleMaxLines;

  /// Optional control on the title row (the logging card's collapse chevron).
  final Widget? titleTrailing;

  /// Content inserted BETWEEN the title and the bar+legend — the logging
  /// card's per-dish breakdown.
  ///
  /// The bar and legend always END the block. They are the meal's identity and
  /// its running total, so they read as the block's floor; opening the card
  /// under them used to leave the total stranded mid-card with detail rows
  /// below it, which reads as a second, contradicting summary.
  final Widget? middle;

  @override
  Widget build(BuildContext context) {
    final kcal =
        kcalLabel == null
            ? null
            : Text(
              kcalLabel!,
              style:
                  compactNutrition
                      ? dashMeta(color: kInk, tabular: true)
                      : dashBody(),
            );

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        if (kcalPlacement != MealBlockKcal.titleRight || kcal == null)
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Expanded(
                child: Text(
                  capitalizeFirst(title),
                  maxLines: titleMaxLines,
                  overflow: TextOverflow.ellipsis,
                  style: dashBody(),
                ),
              ),
              if (titleTrailing != null) titleTrailing!,
            ],
          )
        else
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Expanded(
                child: LayoutBuilder(
                  builder: (context, bounds) {
                    final stacked = mealTitleNeedsStack(
                      context,
                      width: bounds.maxWidth,
                      title: title,
                      kcalLabel: kcalLabel,
                      titleMaxLines: titleMaxLines,
                    );
                    final row = Row(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Expanded(
                          child: Text(
                            capitalizeFirst(title),
                            maxLines: titleMaxLines,
                            overflow: TextOverflow.ellipsis,
                            style: dashBody(),
                          ),
                        ),
                        if (!stacked) ...[const SizedBox(width: 8), kcal],
                      ],
                    );
                    return stacked
                        ? Column(
                          crossAxisAlignment: CrossAxisAlignment.stretch,
                          children: [
                            row,
                            const SizedBox(height: 6),
                            Align(
                              alignment: Alignment.centerRight,
                              child: kcal,
                            ),
                          ],
                        )
                        : row;
                  },
                ),
              ),
              if (titleTrailing != null) titleTrailing!,
            ],
          ),
        if (middle != null) middle!,
        SizedBox(
          height: compactNutrition ? KalloSpacing.sp3 : KalloSpacing.sp2,
        ),
        CompositionBar.compact(segments: segments),
        SizedBox(height: compactNutrition ? KalloSpacing.sp2 : 6),
        // ONE spacing rule for every placement: the legend's entries are
        // distributed across the row, so each sits in equal space. The old
        // mix — fixed 14pt gaps clustering the macros at the left, then a
        // Spacer shoving kcal to the right — made the same legend read
        // differently on a Circle post and on the Log card.
        MacroLegend(
          gramLabels: gramLabels,
          compact: compactNutrition,
          leading: kcalPlacement == MealBlockKcal.legendLeading ? kcal : null,
          trailing: kcalPlacement == MealBlockKcal.legendTrailing ? kcal : null,
        ),
      ],
    );
  }
}
