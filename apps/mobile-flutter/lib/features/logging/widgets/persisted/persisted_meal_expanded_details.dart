import 'package:flutter/material.dart';

import '../macros/macro_trio.dart';
import '../macros/dish_nutrition_row.dart';
import '../../../../theme/calm_tokens.dart';
import '../../../../theme/kallo_colors.dart';
import '../../data/logging_models.dart';
import '../../logic/logging_spacing.dart';
import '../../logic/rounding/rounded_rows.dart';

class PersistedMealExpandedDetails extends StatelessWidget {
  const PersistedMealExpandedDetails({super.key, required this.meal});

  final PersistedMeal meal;

  /// The per-dish breakdown the card opens onto.
  ///
  /// It used to close on a totals row. The card's own legend sums the meal now
  /// — the bar, P/C/F and the kcal figure, three lines above and always on
  /// screen — so the totals line was the same four figures a second time, and
  /// the summary had to cross-fade out to make room for it.
  @override
  Widget build(BuildContext context) {
    final groups = [...meal.mealItemGroups]
      ..sort((a, b) => a.order.compareTo(b.order));
    final shown = roundNutritionRows([
      for (final g in groups) g.nutrition,
    ], meal.nutrition);
    return Padding(
      padding: const EdgeInsets.only(top: LoggingSpacing.section),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Divider(height: 1, thickness: 1, color: KalloColors.borderFaint),
          const SizedBox(height: LoggingSpacing.section),
          for (final (index, group) in groups.indexed)
            Padding(
              padding: const EdgeInsets.symmetric(vertical: LoggingSpacing.row),
              child: DishNutritionRow(
                // The macro figures hug the FIRST line of the dish name. A
                // two-line Vietnamese name used to drag them down to its
                // centre, so the numbers floated between the two lines they
                // belong to the top of.
                // TWO lines, not one. The macro tail is fixed-width, so the
                // name gets ~96pt on a 390 phone — under half of what "Top
                // blade áp chảo" needs (128 measured). At one line, ordinary
                // Vietnamese dish names ellipsize away the part that
                // identifies them; the row grows a line only for the names
                // that need it.
                name: Text(
                  group.name,
                  maxLines: 2,
                  overflow: TextOverflow.ellipsis,
                  style: dashBody(),
                ),
                nutrition: MacroTrio(
                  protein: shown[index].proteinG,
                  carbs: shown[index].carbohydrateG,
                  fat: shown[index].fatG,
                  calories: shown[index].caloriesKcal,
                ),
              ),
            ),
        ],
      ),
    );
  }
}
