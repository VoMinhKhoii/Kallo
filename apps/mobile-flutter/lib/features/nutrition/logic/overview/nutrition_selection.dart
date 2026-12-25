import '../../../../models/nutrition/nutrition.dart';

class NutritionSelection {
  const NutritionSelection({
    this.range = NutritionRangeInput.d7,
    this.scope = NutritionDayScope.complete,
    this.column,
    NutritionDayScope? scopeBefore,
  }) : _scopeBefore = scopeBefore;

  final NutritionRangeInput range;
  final NutritionDayScope scope;
  final int? column;
  final NutritionDayScope? _scopeBefore;

  NutritionRangeInput get request =>
      range == NutritionRangeInput.d7 ? NutritionRangeInput.auto : range;

  bool awaits(NutritionOverview overview) =>
      overview.resolvedRange != range.value;

  bool get canGoBack => _scopeBefore != null;

  NutritionDayScope shownScope({required bool loaded}) =>
      loaded ? scope : _scopeBefore ?? scope;

  NutritionSelection withRange(NutritionRangeInput range) =>
      NutritionSelection(range: range, scope: scope, scopeBefore: _scopeBefore);

  NutritionSelection withScope(NutritionDayScope scope) => NutritionSelection(
    range: range,
    scope: scope,
    scopeBefore: _scopeBefore ?? this.scope,
  );

  NutritionSelection withColumn(int? column) => NutritionSelection(
    range: range,
    scope: scope,
    column: column,
    scopeBefore: _scopeBefore,
  );

  NutritionSelection loaded() =>
      NutritionSelection(range: range, scope: scope, column: column);

  NutritionSelection failed() => NutritionSelection(
    range: range,
    scope: _scopeBefore ?? scope,
    column: column,
  );
}
