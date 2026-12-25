import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../../../../models/nutrition/ingredient.dart';
import '../../../../../../shared/widgets/list/grouped_list_card.dart';
import '../../../../../../theme/calm_tokens.dart';
import '../../../../../../theme/kallo_theme.dart';
import '../../../../logic/manual/manual_display.dart';
import '../../../../../../shared/widgets/feedback/inline_retry.dart';
import '../manual_food_row.dart';
import '../manual_subtitle.dart';

/// The add sheet's list (approved canvas, G2): "Recent" before typing,
/// "Results for “q”" after, with "per 100 g" over the calorie column, and one
/// flat card of foods — the Vietnamese name, then "Raw · English name".
///
/// A food already in the meal says so in place ("Raw · 150 g in meal" and a
/// check), and opens its page to change the amount rather than adding it twice.
class ManualSearchResults extends StatelessWidget {
  const ManualSearchResults({
    super.key,
    this.inFlow = false,
    required this.query,
    required this.resultsAsync,
    required this.itemFor,
    required this.onPick,
    required this.onRetry,
  });

  final String query;
  final AsyncValue<List<IngredientSearchResult>> resultsAsync;

  /// The meal's item for a food id, when that food is already in it.
  final ManualLogItem? Function(String ingredientId) itemFor;
  final ValueChanged<IngredientSearchResult> onPick;
  final VoidCallback onRetry;
  final bool inFlow;

  @override
  Widget build(BuildContext context) {
    final recents = query.isEmpty;
    final children = <Widget>[
      Padding(
        padding: const EdgeInsets.fromLTRB(4, 16, 4, 8),
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.baseline,
          textBaseline: TextBaseline.alphabetic,
          children: [
            Expanded(
              child: Text(
                recents
                    ? 'logging.manualLogging.recent'.tr()
                    : 'logging.manualLogging.resultsFor'.tr(
                      namedArgs: {'query': query},
                    ),
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: kGroupLabel(),
              ),
            ),
            const SizedBox(width: KalloSpacing.sp3),
            Text('logging.manualLogging.per100g'.tr(), style: kGroupLabel()),
          ],
        ),
      ),
      if (resultsAsync.hasError) ...[
        Padding(
          padding: const EdgeInsets.symmetric(vertical: KalloSpacing.sp4),
          child: InlineRetry(
            message:
                (recents
                        ? 'logging.manualLogging.recentsError'
                        : 'logging.manualLogging.searchError')
                    .tr(),
            busy: resultsAsync.isLoading,
            onRetry: onRetry,
          ),
        ),
        if (resultsAsync.valueOrNull case final rows? when rows.isNotEmpty)
          _list(rows),
      ] else
        resultsAsync.when(
          loading: () => _message('logging.manualLogging.searching'.tr()),
          error: (_, _) => const SizedBox.shrink(),
          data: (results) {
            if (results.isEmpty) {
              return _message(
                (recents
                        ? 'logging.manualLogging.recentsHint'
                        : 'logging.manualLogging.noResults')
                    .tr(),
              );
            }
            return _list(results);
          },
        ),
    ];
    final padding = EdgeInsets.only(
      bottom: MediaQuery.viewPaddingOf(context).bottom + KalloSpacing.sp4,
    );
    return inFlow
        ? Padding(padding: padding, child: Column(children: children))
        : ListView(
          keyboardDismissBehavior: ScrollViewKeyboardDismissBehavior.onDrag,
          padding: padding,
          children: children,
        );
  }

  Widget _list(List<IngredientSearchResult> results) => GroupedListCard(
    separatorInset: 0,
    children: [for (final result in results) _row(result)],
  );

  Widget _row(IngredientSearchResult result) {
    final item = itemFor(result.id);
    final inMeal =
        item == null
            ? null
            : 'logging.manualLogging.inMeal'.tr(
              namedArgs: {'grams': formatGrams(item.grams)},
            );
    return ManualFoodRow(
      key: ValueKey(result.id),
      name: result.displayName,
      subtitle:
          inMeal == null
              ? searchSubtitle(result, manualStateWord)
              : mealSubtitle(result, manualStateWord, inMeal),
      kcal: formatKcal(result.per100g.caloriesKcal),
      added: item != null,
      addedLabel: 'logging.manualLogging.added'.tr(),
      semanticLabel: [
        result.displayName,
        if (result.secondaryName != null) result.secondaryName!,
        '${formatKcal(result.per100g.caloriesKcal)} kcal / 100 g',
        if (inMeal != null) inMeal,
      ].join(', '),
      onTap: () => onPick(result),
    );
  }

  Widget _message(String text) => Padding(
    padding: const EdgeInsets.symmetric(vertical: KalloSpacing.sp6),
    child: Text(text, textAlign: TextAlign.center, style: dashMeta()),
  );
}
